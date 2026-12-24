import pytest
from app.tables import deals
from sqlalchemy import select


def column(client, stage):
    rows = [d for d in client.get("/api/deals").json() if d["stage"] == stage]
    return [d["name"] for d in sorted(rows, key=lambda d: d["position"])]


def positions_are_clean(engine):
    with engine.connect() as conn:
        rows = conn.execute(select(deals.c.stage, deals.c.position)).all()
    for stage in {stage for stage, _ in rows}:
        assert sorted(p for s, p in rows if s == stage) == list(range(sum(1 for s, _ in rows if s == stage)))


@pytest.fixture
def board(make):
    """Column New holds A, B, C, D from top to bottom. Proposal holds X, Y."""
    org = make.org()
    ids = {}
    # New deals go to the top, so create them bottom first.
    for name in ["D", "C", "B", "A"]:
        ids[name] = make.deal(org["id"], name=name)["id"]
    for name in ["Y", "X"]:
        ids[name] = make.deal(org["id"], name=name, stage="proposal")["id"]
    return ids


def move(client, deal_id, stage, index):
    response = client.post(f"/api/deals/{deal_id}/move", json={"stage": stage, "index": index})
    assert response.status_code == 200, response.text
    return response.json()


def test_new_deals_start_at_the_top(client, board):
    assert column(client, "new") == ["A", "B", "C", "D"]
    assert column(client, "proposal") == ["X", "Y"]


@pytest.mark.parametrize(
    "name, index, expected",
    [
        ("C", 1, ["A", "C", "B", "D"]),  # up
        ("A", 2, ["B", "C", "A", "D"]),  # down
        ("D", 0, ["D", "A", "B", "C"]),  # to the top
        ("A", 3, ["B", "C", "D", "A"]),  # to the bottom
        ("B", 99, ["A", "C", "D", "B"]),  # past the end lands at the bottom
    ],
)
def test_within_a_column(client, engine, board, name, index, expected):
    move(client, board[name], "new", index)
    assert column(client, "new") == expected
    positions_are_clean(engine)


def test_between_columns_at_an_index(client, engine, board):
    move(client, board["B"], "proposal", 1)
    assert column(client, "new") == ["A", "C", "D"]
    assert column(client, "proposal") == ["X", "B", "Y"]
    positions_are_clean(engine)


def test_into_an_empty_column(client, engine, board):
    move(client, board["C"], "negotiation", 0)
    assert column(client, "negotiation") == ["C"]
    assert column(client, "new") == ["A", "B", "D"]
    positions_are_clean(engine)


def test_the_move_applies_the_stage_rules(client, board):
    moved = move(client, board["A"], "negotiation", 0)
    assert moved["stage"] == "negotiation"
    assert moved["probability"] == 70
    timeline = client.get(f"/api/deals/{board['A']}").json()["timeline"]
    assert [t["description"] for t in timeline] == ["Moved from New to Negotiation"]


def test_a_move_within_a_column_adds_no_entry(client, board):
    move(client, board["A"], "new", 2)
    assert client.get(f"/api/deals/{board['A']}").json()["timeline"] == []


def test_many_moves_keep_positions_clean(client, engine, board):
    for name, stage, index in [
        ("A", "proposal", 0),
        ("X", "new", 3),
        ("Y", "won", 0),
        ("A", "new", 1),
        ("B", "lost", 0),
    ]:
        move(client, board[name], stage, index)
    positions_are_clean(engine)
