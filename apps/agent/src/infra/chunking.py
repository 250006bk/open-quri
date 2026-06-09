"""固定長トークン分割ユーティリティ

本家 quri の apps/pipeline/src/utils/chunk_text.py のコピー
（チャンク分割仕様 max_tokens=150 / overlap=20 を本家の索引と揃えるため）。
元は chatbot-rag の chunk_config.py から移植。
文境界優先のスライディングチャンクで、embedding モデルに適した
サイズ（max_tokens=150）に分割する。
"""

from __future__ import annotations

import re
from dataclasses import dataclass

import tiktoken


@dataclass(frozen=True)
class ChunkConfig:
    max_tokens: int = 150
    overlap_tokens: int = 20
    min_chunk_chars: int = 30


@dataclass(frozen=True)
class TextChunk:
    chunk_idx: int  # 1-indexed（block 内での連番）
    chunk_text: str  # 分割後テキスト（embedding 対象）


# 文境界の分割 regex。
# 日本語: `。．！？!?` + 改行を文末として分割。
# 英語: `.` は略語で頻出するため、代表的な略語（例: `Dr.`, `et al.`）の場合は分割しない。
# 小数点（例: `3.14`）は `.` の直後が数字なので「ピリオド + 空白」のパターンにそもそも
# マッチせず、明示的なルックビハインドなしで除外される。逆に「数字で終わる文 + 次の文」
# （例: `"There are 42. They arrived."`）は分割されるべきなので、`\d\.` のスキップは行わない。
_SENT_SPLIT_RE = re.compile(
    r"(?<=[。．！？!?\n])\s+"
    r"|(?<=[。．！？!?])"
    # 英語ピリオド: 後ろに空白必須、かつ直前が略語ではない
    r"|(?<!Dr\.)(?<!Mr\.)(?<!Ms\.)(?<!Jr\.)(?<!Sr\.)(?<!vs\.)(?<!cf\.)(?<!No\.)"
    r"(?<!Mrs\.)(?<!e\.g\.)(?<!i\.e\.)(?<!etc\.)"
    r"(?<!Prof\.)(?<!Ph\.D\.)"
    r"(?<!et al\.)"
    r"(?<=\.)\s+"
)
_WS_RE = re.compile(r"\s+")
_enc = tiktoken.get_encoding("cl100k_base")


def _clean(s: str) -> str:
    return _WS_RE.sub(" ", (s or "").strip())


def _split_sentences(text: str) -> list[str]:
    t = _clean(text)
    parts = [p.strip() for p in _SENT_SPLIT_RE.split(t) if p and p.strip()]
    out: list[str] = []
    for p in parts:
        if len(_enc.encode(p, disallowed_special=())) > 800:
            out.extend([q.strip() for q in re.split(r"(、|,|;)", p) if q and q.strip()])
        else:
            out.append(p)
    return out


_DEFAULT_CFG = ChunkConfig()


def chunk_text(text: str, cfg: ChunkConfig = _DEFAULT_CFG) -> list[TextChunk]:
    """テキストを固定長トークン単位のチャンクに分割する。

    1 文だけで max_tokens を超える場合はトークン単位で強制分割する。
    チャンク間には overlap_tokens 分の文重複を設ける。
    """
    if not text or not text.strip():
        return []

    sentences = _split_sentences(text)
    chunks: list[TextChunk] = []
    cur: list[str] = []
    cur_tokens = 0
    idx = 1

    def flush(force: bool = False) -> None:
        nonlocal cur, cur_tokens, idx
        if not cur:
            return
        joined = " ".join(cur).strip()
        if len(joined) >= cfg.min_chunk_chars or force:
            chunks.append(TextChunk(chunk_idx=idx, chunk_text=joined))
            idx += 1
        cur, cur_tokens = [], 0

    for s in sentences:
        s = s.strip()
        if not s:
            continue
        s_tok = len(_enc.encode(s, disallowed_special=()))
        if cur_tokens + s_tok <= cfg.max_tokens:
            cur.append(s)
            cur_tokens += s_tok
        else:
            if not cur:
                # 1 文だけで超過 → トークン単位で強制分割
                toks = _enc.encode(s, disallowed_special=())
                step = cfg.max_tokens
                ovlp = cfg.overlap_tokens if cfg.overlap_tokens < step else 0
                start = 0
                while start < len(toks):
                    end = min(start + step, len(toks))
                    total = max(len(toks), 1)
                    win_chars = max(int(len(s) * step / total), 1)
                    char_start = min(len(s), int(start * win_chars / step))
                    seg = s[char_start : char_start + win_chars].strip()
                    if len(seg) >= cfg.min_chunk_chars:
                        chunks.append(TextChunk(chunk_idx=idx, chunk_text=seg))
                        idx += 1
                    if end == len(toks):
                        break
                    start = max(end - ovlp, 0)
                continue
            flush()
            # overlap: 直前チャンクの末尾文を先頭に引き継ぐ
            if cfg.overlap_tokens > 0 and chunks:
                last_sentence = (
                    chunks[-1].chunk_text.split()[-1]
                    if " " in chunks[-1].chunk_text
                    else chunks[-1].chunk_text
                )
                cur = [last_sentence]
                cur_tokens = len(_enc.encode(last_sentence, disallowed_special=()))
            cur.append(s)
            cur_tokens += s_tok

    flush(force=True)
    return chunks
