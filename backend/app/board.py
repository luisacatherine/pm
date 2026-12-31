from typing import Annotated, Self

from pydantic import BaseModel, ConfigDict, StringConstraints, model_validator

Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]


class Card(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    title: Title
    details: str


class Column(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    title: Title
    cardIds: list[str]


class Board(BaseModel):
    """Matches BoardData in the frontend. See docs/DATABASE.md."""

    model_config = ConfigDict(extra="forbid")

    columns: list[Column]
    cards: dict[str, Card]

    @model_validator(mode="after")
    def check_cards_match_columns(self) -> Self:
        placed = [card_id for column in self.columns for card_id in column.cardIds]
        if len(placed) != len(set(placed)):
            raise ValueError("A card appears more than once")
        if set(placed) != set(self.cards):
            raise ValueError("Columns and cards do not match")
        if any(card_id != card.id for card_id, card in self.cards.items()):
            raise ValueError("A card is stored under the wrong id")
        return self
