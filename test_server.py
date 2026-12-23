# /// script
# requires-python = ">=3.11"
# dependencies = ["mcp==1.30.0"]
# ///
"""Exercise a two-turn repair over the actual tool protocol."""
import asyncio
import sys
from pathlib import Path
from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client

async def run():
    params = StdioServerParameters(command=sys.executable,
             args=[str(Path(__file__).with_name('proof_server.py'))])
    async with stdio_client(params) as streams, ClientSession(*streams) as session:
        await session.initialize()
        tools = (await session.list_tools()).tools
        assert [t.name for t in tools] == ['check_antt']
        assert tools[0].inputSchema['required'] == ['source']
        async def check(source, expected):
            result = await session.call_tool('check_antt', {'source': source})
            assert not result.isError, result.content
            data = result.structuredContent
            print(data)
            assert data['status'] == expected, data
            return data
        draft = 'choose : (A B : Type 0) → A → B → B\nchoose A B a b = ?goal\n'
        info = await check(draft,'open')
        goal, = info['goals']
        term, = [v['name'] for v in goal['context'] if v['type']==goal['expected']]
        assert term=='b'
        begin, end = [goal['location'][k] for k in ('start','end')]
        raw = draft.encode()
        assert raw[begin:end] == b'?goal'
        def fill(name):
            return (raw[:begin]+name.encode()+raw[end:]).decode()
        await check(fill('a'),'rejected')
        await check('x'*65537,'failed')
        await check(fill(term),'accepted')

asyncio.run(run())
