# Claude Code Session Inventory

Everything available in this Claude Code session — plugins, skills, agents, and MCP servers.

---

## Plugins (by namespace)

| Plugin | Description |
|--------|-------------|
| **superpowers** | Development workflow disciplines (TDD, debugging, planning, code review, git worktrees, etc.) |
| **vercel** | Full Vercel ecosystem guidance (60+ skills covering Next.js, AI SDK, deployment, storage, etc.) |
| **figma** | Figma-to-code workflows, Code Connect, design system rules |
| **hookify** | Create hooks to prevent unwanted AI behaviors |
| **ralph-loop** | Recurring loop runner |
| **code-review** | Pull request code review |
| **feature-dev** | Guided feature development |
| **claude-md-management** | CLAUDE.md file management and improvement |
| **frontend-design** | High-quality frontend UI generation |
| **claude-code-setup** | Claude Code automation recommendations |
| **skill-creator** | Create, modify, and benchmark skills |
| **claude-api** | Build apps with the Claude/Anthropic API |

---

## Skills (invokable via `/skill-name`)

### Core Workflow

| Skill | Description |
|-------|-------------|
| `superpowers:brainstorming` | Explore intent/requirements before implementation |
| `superpowers:writing-plans` | Design multi-step implementation plans |
| `superpowers:executing-plans` | Execute plans with review checkpoints |
| `superpowers:test-driven-development` | TDD workflow for features/bugfixes |
| `superpowers:systematic-debugging` | Structured debugging methodology |
| `superpowers:verification-before-completion` | Verify work before claiming done |
| `superpowers:requesting-code-review` | Request review of completed work |
| `superpowers:receiving-code-review` | Handle incoming code review feedback |
| `superpowers:finishing-a-development-branch` | Guide branch completion (merge/PR/cleanup) |
| `superpowers:using-git-worktrees` | Isolated feature work in git worktrees |
| `superpowers:subagent-driven-development` | Parallel task execution |
| `superpowers:dispatching-parallel-agents` | Launch 2+ independent agent tasks |
| `superpowers:writing-skills` | Create/edit skills |
| `superpowers:using-superpowers` | Meta-skill for skill discovery |
| `simplify` | Review and simplify changed code |
| `loop` | Run commands on recurring intervals |
| `update-config` | Configure Claude Code settings/hooks |
| `keybindings-help` | Customize keyboard shortcuts |

### Code Quality

| Skill | Description |
|-------|-------------|
| `code-review:code-review` | Review a pull request |
| `feature-dev:feature-dev` | Guided feature development |
| `frontend-design:frontend-design` | Production-grade frontend UI |
| `claude-md-management:revise-claude-md` | Update CLAUDE.md with session learnings |
| `claude-md-management:claude-md-improver` | Audit and improve CLAUDE.md files |
| `claude-code-setup:claude-automation-recommender` | Recommend Claude Code automations for a project |
| `skill-creator:skill-creator` | Create/modify/benchmark skills |
| `claude-api` | Build with Claude API/Anthropic SDK |

### Vercel Platform

| Skill | Description |
|-------|-------------|
| `vercel:deploy` | Deploy to Vercel (preview or production) |
| `vercel:status` | Show project status and recent deployments |
| `vercel:env` | Manage environment variables |
| `vercel:env-vars` | Environment variable best practices |
| `vercel:bootstrap` | Bootstrap a repo with Vercel-linked resources |
| `vercel:vercel-cli` | Vercel CLI guidance |
| `vercel:deployments-cicd` | Deployment and CI/CD pipelines |
| `vercel:marketplace` | Discover/install Marketplace integrations |
| `vercel:vercel-api` | Vercel MCP and REST API |
| `vercel:vercel-functions` | Serverless, Edge, Fluid Compute functions |
| `vercel:vercel-services` | Multiple services in one project |
| `vercel:cron-jobs` | Scheduled task configuration |
| `vercel:vercel-firewall` | DDoS, WAF, rate limiting, bot filtering |
| `vercel:vercel-sandbox` | Ephemeral microVMs for untrusted code |
| `vercel:vercel-flags` | Feature flags and A/B testing |
| `vercel:vercel-queues` | Durable event streaming |
| `vercel:sign-in-with-vercel` | OAuth 2.0/OIDC with Vercel |
| `vercel:observability` | Analytics, Speed Insights, logs, drains |
| `vercel:investigation-mode` | Orchestrated debugging coordinator |
| `vercel:verification` | End-to-end feature verification |
| `vercel:vercel-agent` | AI-powered code review and incident investigation |

### Frameworks & UI

| Skill | Description |
|-------|-------------|
| `vercel:nextjs` | Next.js App Router (v16+) |
| `vercel:shadcn` | shadcn/ui components, theming, registries |
| `vercel:react-best-practices` | React/TSX quality checklist |
| `vercel:turbopack` | Next.js bundler configuration |
| `vercel:turborepo` | Monorepo build orchestration |
| `vercel:swr` | Client-side data fetching with SWR |
| `vercel:geist` | Geist font family setup |
| `vercel:geistdocs` | Documentation site template |
| `vercel:satori` | Dynamic OG image generation |
| `vercel:routing-middleware` | Platform-level request interception |
| `vercel:runtime-cache` | Per-region key-value caching |
| `vercel:micro` | Lightweight HTTP microservices |
| `vercel:v0-dev` | AI code generation with v0 |
| `vercel:ncc` | Compile Node.js modules into single file |

### AI

| Skill | Description |
|-------|-------------|
| `vercel:ai-sdk` | AI SDK v6 (chat, agents, tools, streaming) |
| `vercel:ai-elements` | Pre-built React components for AI UIs |
| `vercel:ai-gateway` | Model routing, failover, cost tracking |
| `vercel:ai-generation-persistence` | ID/URL/cost tracking for LLM generations |
| `vercel:workflow` | Workflow DevKit (durable execution) |
| `vercel:chat-sdk` | Multi-platform chat bots (Slack, Teams, Discord, etc.) |
| `vercel:json-render` | Custom AI chat response rendering |

### Storage & Integrations

| Skill | Description |
|-------|-------------|
| `vercel:vercel-storage` | Blob, Edge Config, Neon, Upstash |
| `vercel:auth` | Authentication (Clerk, Descope, Auth0) |
| `vercel:payments` | Stripe payments integration |
| `vercel:email` | Email with Resend + React Email |
| `vercel:cms` | Headless CMS (Sanity, Contentful, etc.) |

### Browser

| Skill | Description |
|-------|-------------|
| `vercel:agent-browser` | Browser automation for dev-server testing |
| `vercel:agent-browser-verify` | Automated visual verification of dev servers |

### Figma

| Skill | Description |
|-------|-------------|
| `figma:implement-design` | Figma design to production code |
| `figma:code-connect-components` | Map Figma components to code |
| `figma:create-design-system-rules` | Generate design system rules |

### Hookify

| Skill | Description |
|-------|-------------|
| `hookify:hookify` | Create hooks from conversation analysis |
| `hookify:list` | List configured hookify rules |
| `hookify:configure` | Enable/disable rules |
| `hookify:help` | Hookify usage help |
| `hookify:writing-rules` | Write hookify rule syntax |

### Ralph Loop

| Skill | Description |
|-------|-------------|
| `ralph-loop:ralph-loop` | Start Ralph Loop |
| `ralph-loop:help` | Explain Ralph Loop |
| `ralph-loop:cancel-ralph` | Cancel active loop |

---

## Agents (launchable via Agent tool)

| Agent | Description |
|-------|-------------|
| `general-purpose` | Research, search, multi-step tasks |
| `Explore` | Fast codebase exploration (quick/medium/thorough) |
| `Plan` | Software architecture and implementation planning |
| `claude-code-guide` | Answer questions about Claude Code, Agent SDK, Claude API |
| `statusline-setup` | Configure status line settings |
| `superpowers:code-reviewer` | Review completed work against plan and standards |
| `code-simplifier:code-simplifier` | Simplify/refine code for clarity |
| `feature-dev:code-reviewer` | Bug/security/quality code review |
| `feature-dev:code-explorer` | Deep codebase feature analysis |
| `feature-dev:code-architect` | Design feature architectures from existing patterns |
| `vercel:performance-optimizer` | Core Web Vitals, caching, bundle optimization |
| `vercel:deployment-expert` | CI/CD, preview URLs, rollbacks, domain config |
| `vercel:ai-architect` | Design AI-powered apps on Vercel |
| `hookify:conversation-analyzer` | Analyze conversations to find behaviors to prevent |

---

## MCP Servers

### context7
| Tool | Description |
|------|-------------|
| `resolve-library-id` | Resolve a library name to its context7 ID |
| `query-docs` | Retrieve up-to-date documentation for any library |

### Figma (claude.ai)
| Tool | Description |
|------|-------------|
| `get_design_context` | Read designs from Figma (primary tool) |
| `get_screenshot` | Get a screenshot of a Figma node |
| `get_metadata` | Get metadata for a Figma file |
| `get_figjam` | Get FigJam board content |
| `generate_diagram` | Create diagrams in FigJam |
| `add_code_connect_map` | Add Code Connect mapping |
| `get_code_connect_map` | Get existing Code Connect mappings |
| `get_code_connect_suggestions` | Get suggestions for Code Connect |
| `send_code_connect_mappings` | Send Code Connect mappings to Figma |
| `create_design_system_rules` | Create design system rules |
| `get_variable_defs` | Get variable definitions |
| `whoami` | Get current Figma user info |

### Canva (claude.ai)
| Tool | Description |
|------|-------------|
| `generate-design` | Generate a Canva design |
| `generate-design-structured` | Generate structured Canva design |
| `create-design-from-candidate` | Create design from candidate |
| `get-design` | Get design details |
| `get-design-content` | Get design content |
| `get-design-pages` | Get design pages |
| `get-design-thumbnail` | Get design thumbnail |
| `search-designs` | Search designs |
| `export-design` | Export a design |
| `get-export-formats` | Get available export formats |
| `comment-on-design` | Comment on a design |
| `list-comments` | List comments |
| `list-replies` | List replies to comments |
| `reply-to-comment` | Reply to a comment |
| `start-editing-transaction` | Start editing transaction |
| `perform-editing-operations` | Perform editing operations |
| `commit-editing-transaction` | Commit editing transaction |
| `cancel-editing-transaction` | Cancel editing transaction |
| `get-assets` | Get assets |
| `upload-asset-from-url` | Upload asset from URL |
| `create-folder` | Create a folder |
| `search-folders` | Search folders |
| `list-folder-items` | List folder items |
| `move-item-to-folder` | Move item to folder |
| `list-brand-kits` | List brand kits |
| `resize-design` | Resize a design |
| `import-design-from-url` | Import design from URL |
| `resolve-shortlink` | Resolve a Canva shortlink |
| `get-presenter-notes` | Get presenter notes |
| `request-outline-review` | Request outline review |

### Excalidraw (claude.ai)
| Tool | Description |
|------|-------------|
| `create_view` | Create an Excalidraw view |
| `export_to_excalidraw` | Export to Excalidraw format |
| `read_checkpoint` | Read a checkpoint |
| `read_me` | Get Excalidraw instructions |
| `save_checkpoint` | Save a checkpoint |

### Gmail (claude.ai)
| Tool | Description |
|------|-------------|
| `gmail_get_profile` | Get Gmail profile |
| `gmail_search_messages` | Search messages |
| `gmail_read_message` | Read a message |
| `gmail_read_thread` | Read a thread |
| `gmail_create_draft` | Create a draft |
| `gmail_list_drafts` | List drafts |
| `gmail_list_labels` | List labels |

### Google Calendar (claude.ai)
| Tool | Description |
|------|-------------|
| `gcal_list_calendars` | List calendars |
| `gcal_list_events` | List events |
| `gcal_get_event` | Get event details |
| `gcal_create_event` | Create an event |
| `gcal_update_event` | Update an event |
| `gcal_delete_event` | Delete an event |
| `gcal_respond_to_event` | Respond to an event |
| `gcal_find_meeting_times` | Find available meeting times |
| `gcal_find_my_free_time` | Find free time slots |

### Notion (claude.ai)
| Tool | Description |
|------|-------------|
| `notion-search` | Search Notion |
| `notion-fetch` | Fetch a Notion page |
| `notion-create-pages` | Create pages |
| `notion-update-page` | Update a page |
| `notion-duplicate-page` | Duplicate a page |
| `notion-move-pages` | Move pages |
| `notion-create-database` | Create a database |
| `notion-create-view` | Create a view |
| `notion-update-view` | Update a view |
| `notion-update-data-source` | Update data source |
| `notion-create-comment` | Create a comment |
| `notion-get-comments` | Get comments |
| `notion-get-teams` | Get teams |
| `notion-get-users` | Get users |

### Playwright (plugin)
| Tool | Description |
|------|-------------|
| `browser_navigate` | Navigate to a URL |
| `browser_navigate_back` | Go back |
| `browser_snapshot` | Take an accessibility snapshot |
| `browser_take_screenshot` | Take a screenshot |
| `browser_click` | Click an element |
| `browser_hover` | Hover over an element |
| `browser_drag` | Drag an element |
| `browser_type` | Type text |
| `browser_fill_form` | Fill a form |
| `browser_select_option` | Select a dropdown option |
| `browser_press_key` | Press a key |
| `browser_file_upload` | Upload a file |
| `browser_handle_dialog` | Handle a dialog |
| `browser_evaluate` | Evaluate JavaScript |
| `browser_run_code` | Run code in browser |
| `browser_console_messages` | Get console messages |
| `browser_network_requests` | Get network requests |
| `browser_tabs` | List browser tabs |
| `browser_resize` | Resize browser window |
| `browser_wait_for` | Wait for a condition |
| `browser_close` | Close the browser |
| `browser_install` | Install browser |

---

## Built-in Tools

| Tool | Description |
|------|-------------|
| `Bash` | Execute shell commands |
| `Read` | Read files (text, images, PDFs, notebooks) |
| `Write` | Create new files |
| `Edit` | Make targeted edits to existing files |
| `Glob` | Find files by pattern |
| `Grep` | Search file contents with regex |
| `Agent` | Launch specialized subagents |
| `Skill` | Invoke skills/slash commands |
| `WebFetch` | Fetch web pages |
| `WebSearch` | Search the web |
| `TaskCreate/TaskGet/TaskList/TaskUpdate/TaskStop/TaskOutput` | Background task management |
| `TodoWrite` | Manage task checklists |
| `NotebookEdit` | Edit Jupyter notebooks |
| `EnterPlanMode/ExitPlanMode` | Planning mode |
| `EnterWorktree/ExitWorktree` | Git worktree isolation |
| `CronCreate/CronList/CronDelete` | Scheduled tasks |
| `LSP` | Language Server Protocol queries |
| `AskUserQuestion` | Ask the user a question |
