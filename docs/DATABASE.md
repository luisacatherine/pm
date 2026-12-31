# Database

The app uses one SQLite file with two tables. `docs/schema.json` holds the exact definitions.

## Tables

`users`

| Column | Type | Notes |
| --- | --- | --- |
| `id` | integer | Primary key |
| `username` | text | Unique |

`boards`

| Column | Type | Notes |
| --- | --- | --- |
| `id` | integer | Primary key |
| `user_id` | integer | References `users.id`, unique |
| `data` | text | The whole board as JSON |

The unique `user_id` limits each user to one board. Removing that constraint later allows several.

There is no password column. The MVP has one hardcoded account, checked in the backend. Real accounts would need a password hash column.

## Board JSON

`data` has the same shape as `BoardData` in the frontend, so it passes between the database, API, browser and AI without conversion. A shortened example, showing one of the five columns:

```json
{
  "columns": [
    { "id": "col-backlog", "title": "Backlog", "cardIds": ["card-2", "card-1"] }
  ],
  "cards": {
    "card-1": { "id": "card-1", "title": "Align roadmap themes", "details": "Draft quarterly themes." },
    "card-2": { "id": "card-2", "title": "Gather customer signals", "details": "Review support tags." }
  }
}
```

The order of `columns` and `cardIds` is the order shown on screen. Titles cannot be blank, and spaces around them are removed.

JSON Schema cannot express every rule, so the backend also checks these before saving:

- The column ids and their order match the saved board; only titles can change
- Every card appears in exactly one column
- Every id in `cardIds` exists in `cards`
- Each key in `cards` matches that card's `id`

## Creation and storage

- At startup the backend creates the file and tables if they do not exist, then adds the `user` account with the demo board. Existing data is left alone.
- In Docker the file is `/data/pm.db`, on a volume named `pm-data`. It survives stopping, restarting and rebuilding the app.
- To reset to the demo board, stop the app and run `docker volume rm pm-data`. This deletes all saved changes.

## Why JSON instead of a table per item

Separate `columns` and `cards` tables would allow queries across cards, but every read would rebuild the board from several tables and every move would update several rows. The app always loads and saves a whole board, so one JSON value is simpler.

The costs:

- Every change rewrites the whole board, which is negligible at this size
- If the board is open in two tabs, the last save wins
- Searching or reporting across boards would be harder
- Changing the board shape later means updating the stored JSON
