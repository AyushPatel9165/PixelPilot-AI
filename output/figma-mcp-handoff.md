# Figma MCP Handoff

## Configuration

- VS Code workspace config: `.vscode/mcp.json`
- Endpoint: `https://mcp.figma.com/mcp`
- VS Code config status: configured as an HTTP server and available in this Copilot session.
- OpenCode config: `opencode.json`, with the Figma server under `mcp.servers.figma` using the remote endpoint.
- OpenCode CLI version checked: `1.19.6`.

## Authentication and account

VS Code/Copilot Figma access is authenticated. `whoami` returned:

- Account: Ayush Patel
- Team: Ayush Patel's team
- Plan/tier: Starter
- Seat: View
- Role: admin
- Code Layers: enabled

This verifies the identity used by the connected Figma MCP session; it does not establish a separate successful OpenCode login.

## Available Figma MCP tools

The following tools were exposed in the connected session:

`add_code_connect_map`, `create_branch`, `create_custom_skill`, `create_generative_plugin`, `create_new_file`, `create_session`, `create_shader`, `download_assets`, `edit_custom_skill`, `export_video`, `generate_diagram`, `generate_figma_design`, `generate_image`, `generate_vector_illustration`, `get_code_connect_map`, `get_code_connect_suggestions`, `get_comments`, `get_context_for_code_connect`, `get_design_context`, `get_figjam`, `get_generative_plugin`, `get_interaction_context`, `get_libraries`, `get_library_guidelines`, `get_metadata`, `get_motion_context`, `get_screenshot`, `get_shader`, `get_variable_defs`, `html_to_figma`, `list_file_shaders`, `list_generative_plugins`, `list_library_guidelines`, `list_shaders`, `save_file_version`, `search_design_system`, `send_code_connect_mappings`, `send_code_to_figma`, `send_feedback`, `set_comment_resolved_state`, `update_generative_plugin`, `update_library_guidelines`, `update_shader`, `upload_assets`, `use_figma`, `weave_build_workflow`, `weave_cancel_tool_run`, `weave_find_model`, `weave_get_model_run_output`, `weave_get_node_catalog`, `weave_get_tool_inputs`, `weave_get_tool_run_output`, `weave_list_tools`, `weave_request_report`, `weave_run_model`, `weave_search_workspace`, `weave_upload_asset`, `whoami`.

## Capability verification

| Capability | Result | Evidence |
|---|---|---|
| Identity lookup | PASS | `whoami` returned account, team, plan/tier, seat, role, and Code Layers status. |
| Read design metadata | PASS | `get_metadata` returned the test frame and child node IDs. |
| Read design context | PASS | `get_design_context` returned design context, JSX, and a screenshot. |
| Create a Figma file | PASS | `create_new_file` created the temporary test file below. |
| Write design nodes | PASS | `use_figma` created a frame, text, and rounded rectangle. |
| Auto Layout | PASS | The created frame was verified as vertical Auto Layout. |
| Components | NOT TESTED | The relevant Figma write tool is available, but a component mutation was not performed. |
| Variables | NOT TESTED | Variable inspection is available; a variable mutation was not performed. |
| Full website generation | NOT TESTED | `generate_figma_design` is available, but was not used for this integration test. |
| OpenCode connection | FAIL | See the exact CLI output below. |

## Temporary write-test file

- File: `MCP Integration Test - temporary`
- URL: https://www.figma.com/design/jUBeAJWkKxGjMjEymgJpJO
- File key: `jUBeAJWkKxGjMjEymgJpJO`
- Page node: `0:1`
- Frame node: `1:2` — “MCP Test Frame”, 420×180, vertical Auto Layout
- Text node: `1:3` — “Figma MCP write test”
- Rounded rectangle node: `1:4` — 140×48

## OpenCode status and next steps

The current config uses the `mcp.servers.figma` layout. After updating it, the following commands were tested:

```text
opencode mcp list
```

Exact result:

```text
figma failed
SSE error: Non-200 status code (405)
https://mcp.figma.com/mcp
```

```text
opencode mcp auth figma
```

Exact result: `Authentication failed`.

OpenCode therefore is **not verified as connected**. These errors do not establish whether the cause is transport compatibility, authentication, permissions, seat type, or a plan restriction; no cause is inferred. Re-test after resolving OpenCode's MCP endpoint/transport or authentication issue:

```bash
opencode mcp list
opencode mcp auth figma
```

Do not treat the successful VS Code/Copilot connection as proof that OpenCode is authenticated; they are separate clients.

## Limitations

- The successful test proves Figma file and node writes for the tested operations, not component or variable creation.
- The Figma file is a small temporary integration test, not a website design.
- OpenCode authentication and connectivity remain failed as shown above.
