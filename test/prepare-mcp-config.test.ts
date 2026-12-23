import {afterEach, describe, expect, test} from "bun:test";
import {mkdtemp, readFile, rm, symlink, writeFile} from "fs/promises";
import {homedir, tmpdir} from "os";
import {join} from "path";
import {defaultMcpConfigDir, prepareMcpConfig} from "../src/mcp/prepare-mcp-config";
import {BranchInfo} from "../src/github/operations/branch";
import {JunieExecutionContext} from "../src/github/context";
import {CODE_REVIEW_ACTION} from "../src/constants/github";
import {createMockContext} from "./mockContext";

const branchInfo: BranchInfo = {
    baseBranch: "main",
    workingBranch: "feature",
    isNewBranch: false,
} as BranchInfo;

function createContext(prompt: string, junieVersion: string): JunieExecutionContext {
    const context = createMockContext({eventName: "pull_request", isPR: true, entityNumber: 7});
    return {...context, inputs: {...context.inputs, prompt, junieVersion}};
}

describe("prepareMcpConfig inline comment server", () => {
    const configDirs: string[] = [];
    const originalWorkspace = process.env.GITHUB_WORKSPACE;
    const originalHome = process.env.JUNIE_HOME;

    afterEach(async () => {
        if (originalWorkspace === undefined) delete process.env.GITHUB_WORKSPACE;
        else process.env.GITHUB_WORKSPACE = originalWorkspace;
        if (originalHome === undefined) delete process.env.JUNIE_HOME;
        else process.env.JUNIE_HOME = originalHome;
        await Promise.all(configDirs.splice(0).map(dir => rm(dir, {recursive: true, force: true})));
    });

    async function tempDir() {
        const configDir = await mkdtemp(join(tmpdir(), "junie-mcp-config-"));
        configDirs.push(configDir);
        return configDir;
    }

    test("unset or empty JUNIE_HOME keeps the default MCP directory", () => {
        const expected = join(homedir(), ".junie", "mcp");
        delete process.env.JUNIE_HOME;
        expect(defaultMcpConfigDir()).toBe(expected);
        process.env.JUNIE_HOME = "";
        expect(defaultMcpConfigDir()).toBe(expected);
    });

    test.each([false, true])("custom JUNIE_HOME with explicit configDir: %p", async (explicit) => {
        const home = await tempDir();
        process.env.JUNIE_HOME = home;
        const configDir = explicit ? join(home, "explicit") : undefined;
        const expected = join(home, explicit ? "explicit" : "mcp", "mcp.json");
        expect(defaultMcpConfigDir()).toBe(join(home, "mcp"));
        const result = await prepare(createContext("Review this PR and post inline comments", "4171.6"), 7, {configDir});
        expect(result.configPath).toBe(expected);
        expect(result.mcpServers).toContain("github_inline_comment");
    });

    test("does not write MCP tokens into the workspace", async () => {
        const workspace = await tempDir();
        process.env.GITHUB_WORKSPACE = workspace;
        process.env.JUNIE_HOME = join(workspace, ".junie");
        await expect(prepare(createContext("Review this PR", "4171.6"), 7, {}))
            .rejects.toThrow("outside the workspace");
        await expect(readFile(join(workspace, ".junie", "mcp", "mcp.json"))).rejects.toThrow("ENOENT");
    });

    test("replaces a symlink without writing tokens to its target", async () => {
        const dir = await tempDir();
        const target = join(dir, "target");
        await writeFile(target, "untouched");
        await symlink(target, join(dir, "mcp.json"));
        await prepare(createContext("Review this PR", "4171.6"), 7, {configDir: dir});
        expect(await readFile(target, "utf8")).toBe("untouched");
    });

    async function prepare(context: JunieExecutionContext, prNumber: number | undefined, options?: {configDir?: string}) {
        const result = await prepareMcpConfig({
            context,
            githubToken: "token",
            branchInfo,
            allowedMcpServers: [],
            prNumber,
            commitSha: "abc123",
            configDir: options ? options.configDir : await tempDir(),
        });
        const config = JSON.parse(await readFile(result.configPath, "utf-8"));
        return {...result, mcpServers: Object.keys(config.mcpServers)};
    }

    test.each([
        ["3418", true],
        ["3418.9", true],
        ["", true],
        ["not-a-version", true],
        ["3419", false],
        ["3500", false],
        ["latest", false],
    ])("code review with Junie '%s' enables the server: %p", async (junieVersion, enabled) => {
        const result = await prepare(createContext(`Please run ${CODE_REVIEW_ACTION}`, junieVersion), 7);

        expect(result.enabledServers.includes("mcp_github_inline_comment_server")).toBe(enabled);
        expect(result.mcpServers.includes("github_inline_comment")).toBe(enabled);
    });

    test("non-review PR run keeps the server for a remote review capable Junie", async () => {
        const result = await prepare(createContext("Fix the typo", "latest"), 7);

        expect(result.enabledServers).toContain("mcp_github_inline_comment_server");
        expect(result.mcpServers).toContain("github_inline_comment");
    });

    test("run without a PR number does not enable the server", async () => {
        const result = await prepare(createContext(`Please run ${CODE_REVIEW_ACTION}`, "3418"), undefined);

        expect(result.enabledServers).not.toContain("mcp_github_inline_comment_server");
        expect(result.mcpServers).not.toContain("github_inline_comment");
    });
});
