# Junie GitHub Action

A powerful GitHub Action that integrates [Junie](https://www.jetbrains.com/junie/) (JetBrains' AI coding agent) into your GitHub workflows to automate code changes, issue resolution, and PR management. Junie can understand your codebase, implement fixes, review changes, and respond to developer requests directly in issues and pull requests.

## 📑 Table of Contents

- [Features](#features)
- [Quickstart](#quickstart)
  - [Prerequisites](#prerequisites)
  - [Basic Setup](#basic-setup)
- [Jira Integration](#jira-integration)
- [YouTrack Integration](#youtrack-integration)
- [Cookbook](#cookbook)
- [Configuration](#configuration)
  - [Input Parameters](#input-parameters)
  - [Outputs](#outputs)
  - [Required Permissions](#required-permissions)
  - [GitHub Token Considerations](#github-token-considerations)
  - [BYOK Authentication](#byok-authentication)
- [How It Works](#how-it-works)
- [Auto-collect Code Review Feedback](#auto-collect-code-review-feedback)
- [Security Considerations](#security-considerations)
- [Troubleshooting](#troubleshooting)

## Features

- **Interactive Code Assistant**: Responds to @junie-agent mentions in comments, issues, and PRs
- **Issue Resolution**: Automatically implements solutions for GitHub issues
- **PR Management**: Reviews code changes and implements requested modifications
- **Inline Code Reviews**: Create code review comments with GitHub suggestions directly on PR diffs
- **Auto-collect Code Review Feedback**: Optionally collect PR reactions/replies after close and submit feedback automatically (EAP / JUNP license only)
- **Minor PR Fixes**: Quickly implement small changes in PRs using `@junie-agent minor-fix [instruction]`
- **CI Failure Analysis**: Investigates failed checks and suggests fixes using MCP integration
- **Flexible Triggers**: Activate via mentions, assignees, labels, or custom prompts
- **Smart Branch Management**: Context-aware branch creation and management
- **Silent Mode**: Run analysis-only workflows without comments or git operations
- **Single Comment Mode**: Update a single comment instead of creating multiple comments for each run (per workflow)
- **Comprehensive Feedback**: Updates via GitHub comments with links to PRs and commits
- **Rich Job Summaries**: Beautiful markdown reports in GitHub Actions with execution details
- **Attachment Support**: Automatically downloads and processes attachments from GitHub issues and PRs
- **Security-First Design**: Built-in sanitization against prompt injection and automated redaction of sensitive information like GitHub tokens
- **MCP Extensibility**: Integrate custom Model Context Protocol servers for enhanced capabilities
- **Runs on Your Infrastructure**: Executes entirely on your GitHub runners

## Quickstart

### Prerequisites

1. **Authentication** — one of the following:
   - **Junie API Key**: Obtain from [JetBrains Junie](https://junie.jetbrains.com/) and store as `JUNIE_API_KEY`
   - **BYOK (Bring Your Own Key)**: Use your own AI provider key instead — see [BYOK Authentication](#byok-authentication) for details
2. **Repository Permissions**: Admin access to configure secrets and workflows

### Basic Setup

#### Manual Setup

1. Add your Junie API key to repository secrets:
   - Go to **Settings → Secrets and variables → Actions**
   - Create a new secret named `JUNIE_API_KEY`

2. Create `.github/workflows/junie.yml` in your repository:

```yaml
name: Junie

on:
  issue_comment:
    types: [created]
  pull_request_review_comment:
    types: [created]
  issues:
    types: [opened, assigned]
  pull_request_review:
    types: [submitted]

jobs:
  junie:
    if: |
      (github.event_name == 'issue_comment' && contains(github.event.comment.body, '@junie-agent')) ||
      (github.event_name == 'pull_request_review_comment' && contains(github.event.comment.body, '@junie-agent')) ||
      (github.event_name == 'pull_request_review' && contains(github.event.review.body, '@junie-agent')) ||
      (github.event_name == 'issues' && (contains(github.event.issue.body, '@junie-agent') || contains(github.event.issue.title, '@junie-agent')))
    runs-on: ubuntu-latest
    permissions:
      contents: write
      pull-requests: write
      issues: write
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4
        with:
          fetch-depth: 1

      - name: Run Junie
        id: junie
        uses: JetBrains/junie-github-action@v1
        with:
          junie_api_key: ${{ secrets.JUNIE_API_KEY }}
```

**Version Tags:**
- Use `@v0` for the latest v0.x.x version (pre-release)
- Use `@v0.1.0` for a specific version (pinned - no automatic updates)
- Use `@main` for the latest development version (not recommended for production)

3. Start using Junie:
   - Comment `@junie-agent help me fix this bug` on an issue
   - Mention `@junie-agent review this change` in a PR
   - Comment `@junie-agent minor-fix rename variable x to y` in a PR to make quick adjustments

## Jira Integration

🔗 **Want to trigger Junie from Jira?** Check out the [Jira Integration Guide](docs/JIRA_INTEGRATION.md) to automatically implement features and fixes based on Jira issues.

## YouTrack Integration

🔗 **Want to trigger Junie from YouTrack?** Check out the [YouTrack Integration Guide](docs/YOUTRACK_INTEGRATION.md) to automatically implement features and fixes based on YouTrack issues using the **Junie YouTrack App** from JetBrains Marketplace.

## Cookbook

📚 **Looking for practical examples?** Check out the [Cookbook](COOKBOOK.md) for real-world recipes including:

- **Automated Code Review** - Structured PR reviews for code quality and improvements
- **Sync Code → Documentation** - Auto-update docs when code changes
- **Fix Failing CI Tests** - Diagnose and fix test failures automatically
- **Security Audit for Secrets** - Scan commits for accidentally committed credentials

Each recipe includes complete workflows, prompts, and configuration examples you can copy and adapt.

## Configuration

### Input Parameters

#### Trigger Configuration

| Input | Description | Default |
|-------|-------------|---------|
| `trigger_phrase` | Phrase to activate Junie in comments/issues. Redacted in Junie's output and replaced with "the assistant" to prevent self-triggering loops. | `@junie-agent` |
| `assignee_trigger` | Username that triggers when assigned | - |
| `label_trigger` | Label that triggers the action | `junie` |
| `allowed_bots` | Comma-separated list of bot actors (GitHub Apps) allowed to trigger Junie on user events, e.g. `dependabot[bot], renovate`. The `[bot]` suffix is optional, matching is case-insensitive. `*` allows all bots. Empty means **no bots** can trigger Junie. See [Security Considerations](#security-considerations). | - |

#### Branch Management

| Input | Description | Default |
|-------|-------------|---------|
| `base_branch` | Base branch for creating new branches | `github.base_ref` or `github.ref_name` |
| `create_new_branch_for_pr` | Create new branch for PR contributors | `false` |

#### Junie Configuration

| Input | Description | Default    |
|-------|-------------|------------|
| `prompt` | Custom instructions for Junie. Special values: `code-review` for PR reviews, `fix-ci` for CI failure analysis, `minor-fix` for quick PR adjustments. See [Cookbook](COOKBOOK.md) for examples. | -          |
| `junie_version` | Junie CLI version to install | `4289.5`        |
| `model` | Model forwarded to the Junie CLI as `--model=<value>`. Examples include `sonnet`, `opus`, `gpt`, `gpt-codex`, `gemini-pro`, `gemini-flash`, `grok`. | -          |
| `junie_work_dir` | Working directory for Junie files | `/tmp/junie-work` |
| `upload_artifacts` | Upload `junie_work_dir` (task input, CLI output JSON) as the `junie-artifacts` workflow artifact for troubleshooting. Files are copied and known secrets are redacted from the copy before upload. See [Security Considerations](#security-considerations). | `true` |
| `upload_junie_logs` | ⚠️ Additionally include Junie CLI logs and full session transcripts (`~/.junie/logs`, `~/.junie/sessions`) in the artifact. Transcripts contain everything the agent saw and ran, including the environment of the Junie process. Enable only temporarily for debugging. | `false` |
| `junie_guidelines_filename` | Filename of the guidelines file (should be in `<project-root>/.junie` dir) | `guidelines.md` |
| `allowed_mcp_servers` | Comma-separated list of MCP servers to use (e.g., `mcp_github_checks_server`). Note: inline comment server is automatically enabled for PRs, except code reviews with Junie CLI 3419 or newer. | -          |

**Inline Arguments**: You can pass custom Junie CLI arguments directly in comments, issues, or custom prompts using `junie-args:` syntax. These arguments take priority over workflow inputs.

```markdown
@junie-agent fix the bug
junie-args: --model=opus
```

**Available MCP Servers**:
- `mcp_github_checks_server`: Analyze failed GitHub Actions checks and provide detailed error information
- `mcp_github_inline_comment_server`: Create inline code review comments with GitHub suggestions on PRs (automatically enabled for pull requests, except code reviews with Junie CLI 3419 or newer)

**Example configuration**:
```yaml
- uses: JetBrains/junie-github-action@v1
  with:
    junie_api_key: ${{ secrets.JUNIE_API_KEY }}
    allowed_mcp_servers: "mcp_github_checks_server"
    model: "opus"  # Optional: specify which model to use
```

**Note**: The `mcp_github_inline_comment_server` is automatically enabled for `pull_request` events - no manual configuration needed. Code reviews with Junie CLI 3419 or newer (including `latest`) don't get it: the agent posts inline comments itself.

#### Advanced Features

| Input | Description | Default |
|-------|-------------|---------|
| `silent_mode` | Run Junie without comments, branch creation, or commits - only prepare data and output results | `false` |
| `use_single_comment` | Update a single comment for all runs instead of creating new comments each time | `false` |
| `skip_review_summary` | For code review runs: don't post the review summary text. Inline comments are still posted; on EAP a marker/Share-feedback comment is kept for auto-collect. Failures are still reported | `false` |
| `allow_approve` | Allow code-review runs to approve remote pull/merge requests. Set to `false` to keep the agent's approval verdict without issuing remote approval; requires a Junie CLI version that supports `allowApprove`. | `true` |
| `attach_github_context_to_custom_prompt` | Attach GitHub context (PR/issue info, commits, reviews, etc.) when using custom prompt | `false` |
| `auto_collect_feedback` | **EAP / JUNP only.** Collect feedback from reactions/replies on `pull_request` `closed`. Use in a separate closed-PR workflow; review workflows omit the flag (markers are written by default). See [Auto-collect Code Review Feedback](#auto-collect-code-review-feedback). | `false` |

#### Jira Integration

| Input | Description | Default |
|-------|-------------|---------|
| `jira_base_url` | Jira instance base URL (e.g., `https://your-company.atlassian.net`) | - |
| `jira_email` | Jira account email for API authentication | - |
| `jira_api_token` | Jira API token for authentication | - |

For detailed setup instructions, see the [Jira Integration Guide](docs/JIRA_INTEGRATION.md).

#### YouTrack Integration

| Input | Description | Default |
|-------|-------------|---------|
| `youtrack_token` | YouTrack permanent token for posting comments and reading issue data | - |

For detailed setup instructions, see the [YouTrack Integration Guide](docs/YOUTRACK_INTEGRATION.md).

#### Authentication

| Input                 | Description | Required |
|-----------------------|-------------|----------|
| `junie_api_key`       | JetBrains Junie API key | One of `junie_api_key` or a BYOK key is required |
| BYOK key              | BYOK — use your own AI provider key instead of `junie_api_key`. See [BYOK Authentication](#byok-authentication). | One of `junie_api_key` or a BYOK key is required |
| `custom_github_token` | Custom GitHub token (optional) | No |

##### BYOK Authentication

Instead of a Junie API key, you can bring your own AI provider key. The following inputs are supported:

| Input | Provider |
|-------|----------|
| `openai_api_key` | OpenAI |
| `anthropic_api_key` | Anthropic |
| `grok_api_key` | Grok |
| `openrouter_api_key` | OpenRouter |
| `google_api_key` | Google |

**Example — using an Anthropic key:**
```yaml
- uses: JetBrains/junie-github-action@v1
  with:
    anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}
```

**Example — using an OpenRouter key:**
```yaml
- uses: JetBrains/junie-github-action@v1
  with:
    openrouter_api_key: ${{ secrets.OPENROUTER_API_KEY }}
    model: "vendor/model-name"  # Replace with a model supported by your Junie CLI
```

> **Note:** Provide either `junie_api_key` **or** one of the BYOK keys — not both. All API keys are automatically masked in workflow logs.

#### Selecting a model with OpenRouter

First check which models your key can use. In the same Junie CLI version as your workflow, run `/account`, choose OpenRouter under **Use your own API key**, then run `/model`. Replace `vendor/model-name` above with the identifier of an available model. See [OpenRouter setup in Junie](https://junie.jetbrains.com/docs/byok-openrouter.html).

The action passes `openrouter_api_key` through `JUNIE_OPENROUTER_API_KEY` and forwards the model name to the CLI unchanged, including slashes. The CLI determines which models it supports. An OpenRouter catalog ID alone does not guarantee support. See [Junie model selection](https://junie.jetbrains.com/docs/junie-cli-model-selection.html) and [custom model profiles](https://junie.jetbrains.com/docs/custom-llm-models.html).

An inline `junie-args: --model=vendor/model-name` overrides the workflow's `model` input. Use the equals sign and keep secrets out of `junie-args` because the action logs CLI flags.

### Outputs

| Output | Description |
|--------|-------------|
| `branch_name` | Name of the working branch created by Junie |
| `should_skip` | Whether Junie execution was skipped (no trigger matched or no write permissions) |
| `commit_sha` | SHA of the commit created by Junie (if any) |
| `pr_url` | URL of the pull request created by Junie (if any) |
| `junie_title` | Title of the task completion from Junie |
| `junie_summary` | Summary of the changes made by Junie |
| `junie_output_file` | Path on the runner to the Junie CLI JSON output (`junie_output.json`). It is **not** redacted, so do not upload it as an artifact as-is |
| `custom_junie_args` | Custom Junie arguments extracted from prompt/comment (e.g., `--model=value`) |
| `github_token` | The GitHub token used by the action |

**Example usage:**

```yaml
- uses: JetBrains/junie-github-action@v1
  id: junie
  with:
    junie_api_key: ${{ secrets.JUNIE_API_KEY }}

- name: Use outputs
  if: steps.junie.outputs.should_skip != 'true'
  run: |
    echo "Branch: ${{ steps.junie.outputs.branch_name }}"
    echo "Title: ${{ steps.junie.outputs.junie_title }}"
    if [ "${{ steps.junie.outputs.pr_url }}" != "" ]; then
      echo "PR created: ${{ steps.junie.outputs.pr_url }}"
    fi
```

### Required Permissions

The action requires specific GitHub token permissions to perform its operations. Configure these in your workflow:

```yaml
permissions:
  contents: write      # Required to create branches, make commits, and push changes
  pull-requests: write # Required to create PRs, add comments to PRs, and update PR status
  issues: write        # Required to add comments to issues and update issue metadata
  checks: read         # Optional: needed for CI failure analysis with MCP servers
  actions: read        # Optional: needed for CI failure analysis with MCP servers (to fetch logs)
```

**Minimal permissions** for `silent_mode` (read-only operations):
```yaml
permissions:
  contents: read
  pull-requests: read
  issues: read
```

#### Repository Settings for PR Creation

If you're using the default `github.token` and want Junie to create pull requests, you must enable this in your repository settings:

1. Go to **Settings** → **Actions** → **General**
2. Scroll to the **Workflow permissions** section
3. Check **"Allow GitHub Actions to create and approve pull requests"**

Without this setting enabled, the action will fail when attempting to create PRs, even with correct `pull-requests: write` permissions in the workflow.

### GitHub Token Considerations

#### Default Token Limitation

When using the default `github.token` (automatically provided by GitHub Actions), there's an important security limitation you should be aware of:

**⚠️ Pull requests and changes created using the default token will NOT trigger other workflow runs.**

For example, if you use the default token:
```yaml
- uses: JetBrains/junie-github-action@v1
  with:
    junie_api_key: ${{ secrets.JUNIE_API_KEY }}
    # No custom_github_token specified - uses default github.token
```

When Junie creates a PR or pushes commits, the following workflows will **NOT be triggered**:
- Workflows with `pull_request` or `pull_request_target` triggers
- Workflows with `pull_request_review` or `pull_request_review_comment` triggers
- Workflows with `push` triggers (on the new branch)
- Workflows with `create` triggers (for new branches)

**Why?** This is a GitHub security feature designed to prevent accidental infinite workflow loops.

**⚠️ The default token CANNOT modify workflow files in `.github/workflows/` directory.**

If Junie attempts to modify, create, or delete files in the `.github/workflows/` directory, GitHub will reject the push with an error:

```
refusing to allow a GitHub App to create or update workflow without `workflows` permission
```


**To enable workflow file modifications**, you must use a custom token (PAT or GitHub App token) with the `workflow` scope as described below.

#### Using a Custom Token

To allow Junie's changes to trigger other workflows, provide a custom token:

```yaml
- uses: JetBrains/junie-github-action@v1
  with:
    junie_api_key: ${{ secrets.JUNIE_API_KEY }}
    custom_github_token: ${{ secrets.CUSTOM_GITHUB_TOKEN }}
```

**Custom token options:**

##### 1. Personal Access Token (PAT)

- Go to GitHub Settings → Developer settings → Personal access tokens → Fine-grained tokens
- Grant `repo` scope (or fine-grained: Contents, Pull requests, Issues permissions)
- **If Junie needs to modify workflow files:** Also grant `workflow` scope (or fine-grained: Workflows read and write permission)
- Store in repository secrets as `CUSTOM_GITHUB_TOKEN`

##### 2. GitHub App Token (Recommended for organizations)

GitHub App tokens provide fine-grained, auditable access control.

**Setup steps:**

a. **Create and configure the GitHub App:**
   - Set repository permissions: Contents (read/write), Pull requests (read/write), Issues (read/write)
   - **If Junie needs to modify workflow files:** Also enable Workflows (read/write) permission

b. **Install your app to the repository**

c. **Add secrets to repository:**
   - Go to repository Settings → Secrets and variables → Actions
   - Add `APP_ID` with your App ID
   - Add `APP_PRIVATE_KEY` with the entire contents of the `.pem` file

d. **Use in workflow:**

```yaml
jobs:
  junie:
    runs-on: ubuntu-latest
    permissions:
      contents: write
      pull-requests: write
      issues: write
    steps:
      - uses: actions/checkout@v4

      # Generate token from GitHub App
      - uses: actions/create-github-app-token@v1
        id: app-token
        with:
          app-id: ${{ secrets.APP_ID }}
          private-key: ${{ secrets.APP_PRIVATE_KEY }}

      # Use the generated token
      - uses: JetBrains/junie-github-action@v1
        with:
          junie_api_key: ${{ secrets.JUNIE_API_KEY }}
          custom_github_token: ${{ steps.app-token.outputs.token }}
```

## How It Works

1. **Trigger Detection**: The action detects triggers (mentions, labels, assignments, or prompts)
2. **Validation**: Verifies permissions and checks if the actor is human (when applicable - see Security Considerations)
3. **Branch Management**: Creates or checks out the appropriate working branch
4. **Task Preparation**: Converts GitHub context into a Junie-compatible task, applying security sanitization to user-submitted content to prevent prompt injection
5. **Attachment Processing**: Automatically downloads attachments from issues, PRs, and comments
   - Downloaded files are made available to Junie for analysis and context
6. **MCP Setup**: Configures enabled MCP servers for enhanced capabilities
   - **Checks Server**: Analyze CI failures if explicitly enabled
   - **Inline Comment Server**: Automatically enabled for PR code review suggestions
7. **Junie Execution**: Runs Junie CLI with the prepared task and connected MCP tools
8. **Result Processing**: Analyzes changes, determines the action (commit, PR, or comment), and sanitizes Junie's output to redact tokens and prevent self-triggering
9. **Feedback**: Updates GitHub with results, PR links, and commit information

## Auto-collect Code Review Feedback

Optional flow for **EAP (JUNP) licenses only**. The feedback token/link is created only when the Junie API key resolves to license type `JUNP`. For other licenses, `create-link` returns 403, no marker/token is written, and auto-collect has nothing to submit (effectively a no-op).

### How it works

1. **Review workflow** (no flag): after EAP `code-review`, hidden markers (`session`/`run`/`token`, inline `run`) are always written. The **Share feedback** link stays visible.
2. **Collect workflow** (`auto_collect_feedback: "true"` on `pull_request` `closed`): finds markers, groups sessions, maps reactions/replies to a 1-5 rating, submits, and posts a short outcome comment.

Use two workflow files (review on opened/synchronize, collect on closed). Collect uses the GitHub API only; checkout the head commit SHA so the job still runs if the branch was auto-deleted.

```yaml
# .github/workflows/code-review.yml
name: Code Review
on:
  pull_request:
    types: [opened, synchronize]
jobs:
  review:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      pull-requests: write
      issues: write
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 1
      - uses: JetBrains/junie-github-action@v1
        with:
          junie_api_key: ${{ secrets.JUNIE_API_KEY }}
          prompt: "code-review"
          use_single_comment: "true"

# .github/workflows/junie-auto-collect-feedback.yml
name: Junie Auto-collect Feedback
on:
  pull_request:
    types: [closed]
jobs:
  collect:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      pull-requests: write
      issues: write
    steps:
      - uses: actions/checkout@v4
        with:
          ref: ${{ github.event.pull_request.head.sha }}
          fetch-depth: 1
      - uses: JetBrains/junie-github-action@v1
        with:
          junie_api_key: ${{ secrets.JUNIE_API_KEY }}
          auto_collect_feedback: "true"
```

### Behavior

| Signal | Result |
|--------|--------|
| Only positive reactions (`+1`, `heart`) | Rating 4 (one) or 5 (two+) |
| Only negative reactions (`-1`, `confused`) | Rating 2 (one) or 1 (two+) |
| Mixed positive + negative | Junie agent resolves rating + short comment |
| Replies only (no useful reactions) | Junie agent resolves rating + short comment |
| No reactions and no replies | Skip submit |
| Already submitted / invalid token | Skip submit |

Notes:
- EAP / JUNP only; non-EAP keys skip link/marker creation and collect submit.
- `auto_collect_feedback` only enables collect on `pull_request` `closed`.
- If feedback was already submitted via the Share link, collect skips that session.
- Bot reactions are ignored. Closing/merging alone never creates a rating.
- Other GitHub reactions (`laugh`, `hooray`, `rocket`, `eyes`) are ignored.

## Security Considerations

- **Permission Validation**: Only users with write/admin access to the repository can trigger Junie
- **Actor Verification** (`allowed_bots`): the actor must be a human user; bots are rejected unless explicitly allow-listed
  - ✅ **Applies to all user-triggered events**: `issues`, `issue_comment`, `pull_request` / `pull_request_target`, `pull_request_review`, `pull_request_review_comment`, `push` — in trigger-phrase mode **and** when a fixed `prompt` is provided
  - ✅ **`workflow_run`**: the upstream run's actor, the actor that re-ran it, and, for a run from a fork, the fork's owner must all pass the same checks. A failed CI run of an outsider's fork PR is skipped, because its branch name and logs are untrusted input for Junie. Only upstream `push`, `pull_request`, `merge_group`, `workflow_dispatch` and `schedule` runs are handled: for other events (e.g. `pull_request_review`) GitHub reports the base repository even for fork PRs
  - ❌ **Does NOT apply to** other system-triggered events: `workflow_dispatch`, `schedule`, `repository_dispatch`, `check_suite` — secure those with workflow `permissions:` and `if:` conditions
  - By default (`allowed_bots` empty) **no bot can trigger Junie**. GitHub Apps cannot be checked against repository collaborators, so an app installed only on a fork would otherwise be able to push to a PR branch and run Junie on your runner with your workflow's token and secrets
  - To let trusted automation trigger Junie, list it explicitly: `allowed_bots: "dependabot[bot], renovate"`. Use `allowed_bots: "*"` only if you fully control who can produce events in your repository
  - ⚠️ **`pull_request_target` + forks**: the workflow runs with the base repository's token while Junie checks out the fork's head. Only enable this for trusted contributors, keep `allowed_bots` empty, and avoid granting `contents: write` to such workflows
- **Content Sanitization**: Protects against prompt injection by removing malicious instructions hidden in HTML comments, invisible characters, image alt text, link titles, and obfuscated entities
- **Output Redaction**: Automatically redacts GitHub tokens and replaces trigger phrases (replaced with "the assistant") in Junie's responses to prevent accidental token exposure and self-triggering loops
- **Token Management**: Supports custom GitHub tokens for enhanced security
- **Credentials never reach the command line**: `junie_api_key` and BYOK keys are handed to the Junie CLI exclusively through environment variables (`JUNIE_API_KEY`, `JUNIE_<PROVIDER>_API_KEY`). Argv is readable by every process on the runner (including MCP servers and project scripts started by the agent), and Junie CLI builds `<= 3419.x` logged it to `~/.junie/logs`
- **Workflow artifacts** (`upload_artifacts`, `upload_junie_logs`): artifacts can be downloaded by **anyone with read access** to the repository (7-day retention), so treat them as semi-public
  - By default only `junie_work_dir` (task input and CLI output JSON) is uploaded; Junie CLI logs and session transcripts are **not**
  - The files are copied to a separate stage directory and only the copy is redacted and uploaded, so your working directory and checkout are never modified. Symlinks and other non-regular files are dropped from the copy
  - All known secrets (`junie_api_key`, BYOK keys, GitHub/Jira/YouTrack tokens, including their JSON-escaped forms) and common credential shapes (`--auth=…`, `Bearer …`, `ghp_…`, `sk-…`) are redacted from every uploaded file. If redaction fails, nothing is uploaded. This is a safety net, not a substitute for keeping secrets out of logs
  - Set `upload_junie_logs: "true"` only for short-lived debugging: session transcripts include the output of every command Junie ran in your repository (e.g. `env`, `cat .env`) and the **full environment of the Junie process**. Only secrets known to the action are redacted; other secrets you expose to the job via `env:` (cloud credentials, tokens of other services) are **not**. On self-hosted runners `~/.junie` persists between runs, so logs of previous runs are included too
  - Set `upload_artifacts: "false"` to disable uploads entirely; the `junie_output_file` output still points to the CLI output on the runner

## Troubleshooting

### Action Doesn't Trigger

- Verify the trigger phrase matches (default: `@junie-agent`)
- Check workflow `if:` condition includes your event type
- Ensure actor has write permissions
- If the event was produced by a bot/GitHub App (e.g. `dependabot[bot]`), add it to `allowed_bots` — bots are rejected by default, even with a fixed `prompt`
- Review GitHub Actions logs for validation errors

### Junie Fails to Execute

- Verify that either `junie_api_key` or a BYOK key (`openai_api_key`, `anthropic_api_key`, `grok_api_key`, `openrouter_api_key`, `google_api_key`) is set correctly in your repository secrets
- Check Junie version compatibility (`junie_version` input)
- Review the `junie-artifacts` artifact (`junie_output.json` contains the CLI error) or read the file from the `junie_output_file` output in a later step. For deeper debugging temporarily set `upload_junie_logs: "true"` to include CLI logs and session transcripts — see [Security Considerations](#security-considerations) before doing so in a repository with many read-access users
- Ensure runner has internet access for API calls

### No PR Created

- Check if branch already exists (may push to existing branch)
- Verify `create_new_branch_for_pr` setting for PR scenarios
- Review action outputs for `ACTION_TO_DO` value
- Ensure there are actual file changes to commit
