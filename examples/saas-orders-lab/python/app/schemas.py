from pydantic import BaseModel, ConfigDict, Field, model_validator


class LoginInput(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    username: str = Field(min_length=1, max_length=64, pattern=r"^[a-z][a-z0-9-]*$")
    password: str = Field(min_length=1, max_length=128)


class ItemInput(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    skuId: str = Field(min_length=1, max_length=64, pattern=r"^[a-z0-9-]+$")
    quantity: int = Field(ge=1, le=100)


class CreateOrder(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    items: list[ItemInput] = Field(min_length=1, max_length=10)

    @model_validator(mode="after")
    def unique_skus(self):
        if len({item.skuId for item in self.items}) != len(self.items):
            raise ValueError("Each skuId may appear only once")
        return self


class Command(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    expectedVersion: int = Field(ge=1, le=9007199254740991)

