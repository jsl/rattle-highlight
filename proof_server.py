# /// script
# requires-python = ">=3.11"
# dependencies = ["mcp==1.30.0"]
# ///
"""Stdio only. No network listener, evaluator endpoint or user-controlled paths."""
from typing import Any
from mcp.server.fastmcp import FastMCP
from mcp.types import ToolAnnotations
from agent import check_antt as run_check, TOOL

server = FastMCP('AnTT preview')

@server.tool(description=TOOL['description'], structured_output=True,
             annotations=ToolAnnotations(readOnlyHint=True, openWorldHint=False))
def check_antt(source: str) -> dict[str, Any]:
    return run_check(source)

if __name__ == '__main__':
    server.run(transport="stdio")
