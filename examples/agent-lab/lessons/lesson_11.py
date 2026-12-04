import asyncio
async def read(name, delay):
    await asyncio.sleep(delay)
    return name
async def main():
    async with asyncio.TaskGroup() as group:
        first = group.create_task(read("doc-a", 0.01))
        second = group.create_task(read("doc-b", 0.01))
    print([first.result(), second.result()])
    try:
        async with asyncio.timeout(0.005):
            await read("slow", 0.1)
    except TimeoutError:
        print("timed_out")
asyncio.run(main())
