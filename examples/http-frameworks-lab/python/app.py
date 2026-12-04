import asyncio
from contextlib import asynccontextmanager
from threading import get_ident
from typing import Annotated

from fastapi import FastAPI, HTTPException, Path, Query
from pydantic import BaseModel, ConfigDict, Field, field_validator


class NoteInput(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    title: str = Field(min_length=1, max_length=80)

    @field_validator("title")
    @classmethod
    def clean_title(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("title_empty")
        return cleaned


class NoteOutput(BaseModel):
    id: int
    title: str


def thread_probe(loop_thread: int) -> dict[str, bool]:
    return {"in_loop_thread": get_ident() == loop_thread}


def create_app() -> FastAPI:
    @asynccontextmanager
    async def lifespan(application: FastAPI):
        application.state.loop_thread = get_ident()
        yield

    application = FastAPI(lifespan=lifespan)
    notes: list[dict] = []
    entered = 0
    pair_ready = asyncio.Event()

    @application.get("/health")
    async def health():
        return {"framework": "fastapi", "ok": True}

    @application.post("/notes", status_code=201, response_model=NoteOutput)
    async def add_note(body: NoteInput):
        note = {"id": len(notes) + 1, "title": body.title, "internal": "not_public"}
        notes.append(note)
        return note

    @application.get("/notes", response_model=list[NoteOutput])
    async def list_notes(limit: Annotated[int, Query(ge=1, le=20)] = 10):
        return notes[:limit]

    @application.get("/notes/{note_id}", response_model=NoteOutput)
    async def read_note(note_id: Annotated[int, Path(gt=0)]):
        for note in notes:
            if note["id"] == note_id:
                return note
        raise HTTPException(status_code=404, detail="note_not_found")

    @application.get("/execution/sync")
    def synchronous_handler():
        return thread_probe(application.state.loop_thread)

    @application.get("/execution/async")
    async def asynchronous_handler():
        await asyncio.sleep(0)
        return thread_probe(application.state.loop_thread)

    @application.get("/execution/direct")
    async def direct_helper_handler():
        return thread_probe(application.state.loop_thread)

    @application.get("/execution/pair")
    async def cooperative_pair():
        nonlocal entered
        entered += 1
        if entered >= 2:
            pair_ready.set()
        await asyncio.wait_for(pair_ready.wait(), timeout=2)
        return {"entered": entered}

    return application


app = create_app()
