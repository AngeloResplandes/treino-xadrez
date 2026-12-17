# /// script
# requires-python = ">=3.11,<3.14"
# dependencies = [
#   "maia3 @ git+https://github.com/CSSLab/maia3@1e13597c42d4858b7cfd7cfdae01e297263364b2",
# ]
# ///
"""Gera as posições de referência com o modelo oficial do Maia-3.

Uso: uv run tools/maia-reference/generate.py > src/engines/maia/reference.json
"""

import json
import random

import chess
import torch
from maia3.dataset import get_historical_tokens, get_legal_moves_mask, tokenize_board
from maia3.uci import Maia3UCIEngine, parse_args
from maia3.utils import get_all_possible_moves, mirror_move

REVISION = "b6559de2398d7140b985f28fd2c19fb5e47ddabe"

# Casos que uma conversão errada costuma quebrar: pretas na vez, roque, en passant, promoção e xeque.
SPECIAL = [
    chess.STARTING_FEN,
    "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1",
    "r3k2r/pppq1ppp/2npbn2/2b1p3/2B1P3/2NPBN2/PPPQ1PPP/R3K2R w KQkq - 0 8",
    "r3k2r/pppq1ppp/2npbn2/2b1p3/2B1P3/2NPBN2/PPPQ1PPP/R3K2R b KQkq - 0 8",
    "rnbqkbnr/1pp1pppp/p7/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3",
    "rnbqkbnr/pppp1ppp/8/8/3Pp3/2N2N2/PPP1PPPP/R1BQKB1R b KQkq d3 0 3",
    "1n2k3/P7/8/8/8/8/6p1/4K2N w - - 0 1",
    "1n2k3/P7/8/8/8/8/6p1/4K2N b - - 0 1",
    "rnbqk1nr/pppp1ppp/8/4p3/1b1P4/2N5/PPP1PPPP/R1BQKBNR w KQkq - 2 3",
    "4k3/8/8/3q4/8/2N5/8/4K3 w - - 0 1",
]


def positions(total: int) -> list[str]:
    rng = random.Random(2026)
    fens = list(SPECIAL)
    while len(fens) < total:
        board = chess.Board()
        for _ in range(rng.randint(4, 90)):
            if board.is_game_over():
                break
            board.push(rng.choice(list(board.legal_moves)))
        if not board.is_game_over():
            fens.append(board.fen())
    return fens


def main() -> None:
    cfg = parse_args(["--model", "maia3-5m", "--device", "cpu", "--revision", REVISION])
    engine = Maia3UCIEngine(cfg)
    engine.ensure_model_loaded()
    vocabulary = {move: index for index, move in enumerate(get_all_possible_moves())}
    by_index = {index: move for move, index in vocabulary.items()}
    rng = random.Random(64)

    cases = []
    for fen in positions(50):
        board = chess.Board(fen)
        rating = rng.randrange(600, 2601, 50)
        tokens = get_historical_tokens([tokenize_board(board)], cfg, 0.0, 0.0, 0.0, 0.0).unsqueeze(0)
        ratings = torch.tensor([rating])
        with torch.no_grad():
            move_logits, value_logits, _ = engine.model(tokens, ratings, ratings)
        legal = get_legal_moves_mask(board, vocabulary)
        policy = torch.softmax(move_logits[0].float().masked_fill(~legal, float("-inf")), dim=-1)
        moves = {}
        for index in legal.nonzero().flatten().tolist():
            uci = by_index[index] if board.turn == chess.WHITE else mirror_move(by_index[index])
            moves[uci] = round(policy[index].item(), 6)
        win = torch.softmax(value_logits[0].float(), dim=-1)[2].item()
        cases.append({"fen": fen, "rating": rating, "win": round(win, 6), "moves": moves})

    print("[\n" + ",\n".join(json.dumps(case) for case in cases) + "\n]")


if __name__ == "__main__":
    main()
