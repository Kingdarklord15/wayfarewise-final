"""Load markdown/text documents and split them into heading-aware chunks."""
import hashlib
import re
from dataclasses import asdict, dataclass
from pathlib import Path

FRONT_MATTER = re.compile(r"^---\s*\n(.*?)\n---\s*\n", re.S)
HEADING = re.compile(r"^(#{1,3})\s+(.*)$", re.M)


@dataclass
class Chunk:
    id: str
    doc_id: str
    title: str
    section: str
    destination: str
    source: str
    text: str

    def to_dict(self):
        return asdict(self)


def parse_document(raw, fallback_title):
    meta = {}
    match = FRONT_MATTER.match(raw)
    if match:
        for line in match.group(1).splitlines():
            if ":" in line:
                key, value = line.split(":", 1)
                meta[key.strip()] = value.strip()
        raw = raw[match.end():]
    meta.setdefault("title", fallback_title)
    meta.setdefault("destination", "general")
    return meta, raw


def split_sections(body):
    """Yield (section_title, text) pairs split on ## / ### headings."""
    positions = [(m.start(), m.group(2).strip()) for m in HEADING.finditer(body) if len(m.group(1)) >= 2]
    if not positions:
        yield "Overview", body.strip()
        return
    intro = body[: positions[0][0]]
    intro = HEADING.sub("", intro).strip()
    if intro:
        yield "Overview", intro
    for index, (start, title) in enumerate(positions):
        end = positions[index + 1][0] if index + 1 < len(positions) else len(body)
        text = body[start:end].split("\n", 1)[1].strip() if "\n" in body[start:end] else ""
        if text:
            yield title, text


def window(text, max_words=170, overlap=35):
    words = text.split()
    if len(words) <= max_words:
        yield text
        return
    step = max_words - overlap
    for start in range(0, len(words), step):
        piece = words[start:start + max_words]
        if len(piece) < 25 and start:
            break
        yield " ".join(piece)


def chunk_file(path: Path, root: Path):
    raw = path.read_text(encoding="utf-8")
    meta, body = parse_document(raw, path.stem.replace("-", " ").title())
    doc_id = str(path.relative_to(root)).replace("\\", "/")
    chunks = []
    for section, text in split_sections(body):
        for part_no, part in enumerate(window(text)):
            digest = hashlib.sha1(f"{doc_id}|{section}|{part_no}|{part}".encode()).hexdigest()[:12]
            chunks.append(
                Chunk(
                    id=digest,
                    doc_id=doc_id,
                    title=meta["title"],
                    section=section,
                    destination=meta["destination"],
                    source=doc_id,
                    text=part,
                )
            )
    return chunks


def load_corpus(root: Path):
    root = Path(root)
    chunks = []
    for path in sorted(list(root.rglob("*.md")) + list(root.rglob("*.txt"))):
        chunks.extend(chunk_file(path, root))
    return chunks
