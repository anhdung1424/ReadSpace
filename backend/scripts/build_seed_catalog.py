"""Build the curated seed catalog from Open Library metadata.

This is a *development-time* tool. It is NOT used at runtime: the generated
JSON file (apps/catalog/data/seed_books.json) is committed and loaded by
`python manage.py seed_catalog`, so the app works without network access.

Every bibliographic field comes from Open Library responses; nothing is
invented. Category assignment is an editorial choice made in CURATED below.

Usage (from backend/):
    uv run python scripts/build_seed_catalog.py
"""

from __future__ import annotations

import json
import re
import sys
import time
import unicodedata
import urllib.parse
import urllib.request
from pathlib import Path

USER_AGENT = "ReadSpace/0.1 (student course project; seed catalog builder)"
BASE = "https://openlibrary.org"
OUT = Path(__file__).resolve().parent.parent / "apps" / "catalog" / "data" / "seed_books.json"

CATEGORIES = {
    "classics": "Kinh điển",
    "literary-fiction": "Văn học đương đại",
    "vietnamese-literature": "Văn học Việt Nam",
    "science-fiction": "Khoa học viễn tưởng",
    "fantasy": "Giả tưởng",
    "mystery-thriller": "Trinh thám & Ly kỳ",
    "history": "Lịch sử",
    "memoir-biography": "Hồi ký & Tiểu sử",
    "science": "Khoa học",
    "psychology-self": "Tâm lý & Phát triển bản thân",
    "philosophy": "Triết học",
    "business": "Kinh doanh & Kinh tế",
    "poetry": "Thơ",
    "children-ya": "Thiếu nhi & Tuổi mới lớn",
}

# title | author | comma-separated category slugs
CURATED = """
Pride and Prejudice|Jane Austen|classics
Nineteen Eighty-Four|George Orwell|classics,science-fiction
Animal Farm|George Orwell|classics
To Kill a Mockingbird|Harper Lee|classics
The Great Gatsby|F. Scott Fitzgerald|classics
Moby Dick|Herman Melville|classics
Jane Eyre|Charlotte Brontë|classics
Wuthering Heights|Emily Brontë|classics
Crime and Punishment|Fyodor Dostoyevsky|classics
The Brothers Karamazov|Fyodor Dostoyevsky|classics,philosophy
Anna Karenina|Leo Tolstoy|classics
War and Peace|Leo Tolstoy|classics,history
Les Misérables|Victor Hugo|classics
The Count of Monte Cristo|Alexandre Dumas|classics
Don Quixote|Miguel de Cervantes|classics
Frankenstein|Mary Shelley|classics,science-fiction
Dracula|Bram Stoker|classics
The Picture of Dorian Gray|Oscar Wilde|classics
Great Expectations|Charles Dickens|classics
One Hundred Years of Solitude|Gabriel García Márquez|classics,literary-fiction
The Old Man and the Sea|Ernest Hemingway|classics
Of Mice and Men|John Steinbeck|classics
The Grapes of Wrath|John Steinbeck|classics
Brave New World|Aldous Huxley|classics,science-fiction
Fahrenheit 451|Ray Bradbury|classics,science-fiction
The Catcher in the Rye|J. D. Salinger|classics
Lord of the Flies|William Golding|classics
The Little Prince|Antoine de Saint-Exupéry|classics,children-ya
The Stranger|Albert Camus|classics,philosophy
The Metamorphosis|Franz Kafka|classics
Madame Bovary|Gustave Flaubert|classics
Little Women|Louisa May Alcott|classics,children-ya
Norwegian Wood|Haruki Murakami|literary-fiction
Kafka on the Shore|Haruki Murakami|literary-fiction|Murakami
Never Let Me Go|Kazuo Ishiguro|literary-fiction,science-fiction
The Remains of the Day|Kazuo Ishiguro|literary-fiction
Klara and the Sun|Kazuo Ishiguro|literary-fiction,science-fiction
The Kite Runner|Khaled Hosseini|literary-fiction
A Thousand Splendid Suns|Khaled Hosseini|literary-fiction
The Alchemist|Paulo Coelho|literary-fiction
Life of Pi|Yann Martel|literary-fiction
The Book Thief|Markus Zusak|literary-fiction,children-ya
Beloved|Toni Morrison|literary-fiction
The Road|Cormac McCarthy|literary-fiction
Atonement|Ian McEwan|literary-fiction
The Shadow of the Wind|Carlos Ruiz Zafón|literary-fiction,mystery-thriller
The Midnight Library|Matt Haig|literary-fiction
Where the Crawdads Sing|Delia Owens|literary-fiction,mystery-thriller
Normal People|Sally Rooney|literary-fiction
The God of Small Things|Arundhati Roy|literary-fiction
Pachinko|Min Jin Lee|literary-fiction,history
Stoner|John Williams|literary-fiction
The Name of the Rose|Umberto Eco|literary-fiction,mystery-thriller
Kokoro|Natsume Sōseki|classics,literary-fiction
Snow Country|Yasunari Kawabata|classics,literary-fiction
Siddhartha|Hermann Hesse|classics,philosophy
The Sorrow of War|Bảo Ninh|vietnamese-literature,literary-fiction|Bao Ninh
Dumb Luck|Vũ Trọng Phụng|vietnamese-literature,classics
The Tale of Kieu|Nguyễn Du|vietnamese-literature,poetry,classics
Paradise of the Blind|Dương Thu Hương|vietnamese-literature,literary-fiction|Duong Thu Huong
Novel Without a Name|Dương Thu Hương|vietnamese-literature,literary-fiction|Duong Thu Huong
The Sympathizer|Viet Thanh Nguyen|vietnamese-literature,literary-fiction
The Refugees|Viet Thanh Nguyen|vietnamese-literature,literary-fiction
On Earth We're Briefly Gorgeous|Ocean Vuong|vietnamese-literature,literary-fiction
Night Sky with Exit Wounds|Ocean Vuong|vietnamese-literature,poetry
The Mountains Sing|Nguyễn Phan Quế Mai|vietnamese-literature,history
Dust Child|Nguyễn Phan Quế Mai|vietnamese-literature,literary-fiction
Ticket to Childhood|Nguyễn Nhật Ánh|vietnamese-literature,children-ya
The Gangster We Are All Looking For|lê thi diem thúy|vietnamese-literature,literary-fiction
The Book of Salt|Monique Truong|vietnamese-literature,literary-fiction
Dế Mèn phiêu lưu ký|Tô Hoài|vietnamese-literature,children-ya
Mắt biếc|Nguyễn Nhật Ánh|vietnamese-literature
Tôi thấy hoa vàng trên cỏ xanh|Nguyễn Nhật Ánh|vietnamese-literature,children-ya
Số đỏ|Vũ Trọng Phụng|vietnamese-literature,classics
Dune|Frank Herbert|science-fiction
Foundation|Isaac Asimov|science-fiction
I, Robot|Isaac Asimov|science-fiction
Neuromancer|William Gibson|science-fiction
The Left Hand of Darkness|Ursula K. Le Guin|science-fiction
The Dispossessed|Ursula K. Le Guin|science-fiction,philosophy
The Hitchhiker's Guide to the Galaxy|Douglas Adams|science-fiction
Ender's Game|Orson Scott Card|science-fiction,children-ya
The Martian|Andy Weir|science-fiction
Project Hail Mary|Andy Weir|science-fiction
The Three-Body Problem|Liu Cixin|science-fiction
Hyperion|Dan Simmons|science-fiction
Do Androids Dream of Electric Sheep?|Philip K. Dick|science-fiction
Solaris|Stanisław Lem|science-fiction
Kindred|Octavia E. Butler|science-fiction,history
The Handmaid's Tale|Margaret Atwood|science-fiction,literary-fiction
The Hobbit|J. R. R. Tolkien|fantasy,classics
The Fellowship of the Ring|J. R. R. Tolkien|fantasy
A Game of Thrones|George R. R. Martin|fantasy
The Name of the Wind|Patrick Rothfuss|fantasy
A Wizard of Earthsea|Ursula K. Le Guin|fantasy,children-ya
Harry Potter and the Philosopher's Stone|J. K. Rowling|fantasy,children-ya
The Lion, the Witch and the Wardrobe|C. S. Lewis|fantasy,children-ya
Mistborn|Brandon Sanderson|fantasy
American Gods|Neil Gaiman|fantasy
The Night Circus|Erin Morgenstern|fantasy
Circe|Madeline Miller|fantasy,literary-fiction
The Song of Achilles|Madeline Miller|fantasy,literary-fiction
The Hound of the Baskervilles|Arthur Conan Doyle|mystery-thriller,classics
Murder on the Orient Express|Agatha Christie|mystery-thriller
And Then There Were None|Agatha Christie|mystery-thriller
Gone Girl|Gillian Flynn|mystery-thriller
The Girl with the Dragon Tattoo|Stieg Larsson|mystery-thriller
The Da Vinci Code|Dan Brown|mystery-thriller
Rebecca|Daphne du Maurier|mystery-thriller,classics
The Big Sleep|Raymond Chandler|mystery-thriller
The Silent Patient|Alex Michaelides|mystery-thriller
In Cold Blood|Truman Capote|history,mystery-thriller
Sapiens|Yuval Noah Harari|history,science
Homo Deus|Yuval Noah Harari|history,science
Guns, Germs, and Steel|Jared Diamond|history,science
The Diary of a Young Girl|Anne Frank|memoir-biography,history
Night|Elie Wiesel|memoir-biography,history
Man's Search for Meaning|Viktor E. Frankl|psychology-self,memoir-biography
Educated|Tara Westover|memoir-biography
Becoming|Michelle Obama|memoir-biography
Steve Jobs|Walter Isaacson|memoir-biography,business
Long Walk to Freedom|Nelson Mandela|memoir-biography,history
The Wright Brothers|David McCullough|history,memoir-biography
A Brief History of Time|Stephen Hawking|science
Cosmos|Carl Sagan|science
The Selfish Gene|Richard Dawkins|science
The Gene|Siddhartha Mukherjee|science
The Emperor of All Maladies|Siddhartha Mukherjee|science,history
Silent Spring|Rachel Carson|science
The Immortal Life of Henrietta Lacks|Rebecca Skloot|science,history
Why We Sleep|Matthew Walker|science,psychology-self
A Short History of Nearly Everything|Bill Bryson|science
Thinking, Fast and Slow|Daniel Kahneman|psychology-self,science
Atomic Habits|James Clear|psychology-self
Deep Work|Cal Newport|psychology-self,business
The Power of Habit|Charles Duhigg|psychology-self
Quiet|Susan Cain|psychology-self
Mindset|Carol S. Dweck|psychology-self
How to Win Friends and Influence People|Dale Carnegie|psychology-self,business
The 7 Habits of Highly Effective People|Stephen R. Covey|psychology-self,business
Flow|Mihaly Csikszentmihalyi|psychology-self
Grit|Angela Duckworth|psychology-self
Meditations|Marcus Aurelius|philosophy,classics
The Republic|Plato|philosophy,classics
Thus Spoke Zarathustra|Friedrich Nietzsche|philosophy,classics
The Myth of Sisyphus|Albert Camus|philosophy
Tao Te Ching|Laozi|philosophy,classics
Sophie's World|Jostein Gaarder|philosophy,children-ya
The Art of War|Sun Tzu|philosophy,history
Zero to One|Peter Thiel|business
The Lean Startup|Eric Ries|business
Good to Great|Jim Collins|business
Rich Dad, Poor Dad|Robert T. Kiyosaki|business
The Psychology of Money|Morgan Housel|business,psychology-self
Freakonomics|Steven D. Levitt|business,science
Shoe Dog|Phil Knight|business,memoir-biography
Thinking in Systems|Donella H. Meadows|business,science
Leaves of Grass|Walt Whitman|poetry,classics
The Prophet|Kahlil Gibran|poetry,philosophy
Milk and Honey|Rupi Kaur|poetry
Gitanjali|Rabindranath Tagore|poetry,classics
Charlotte's Web|E. B. White|children-ya,classics
Matilda|Roald Dahl|children-ya
The Giver|Lois Lowry|children-ya,science-fiction
The Hunger Games|Suzanne Collins|children-ya,science-fiction
Anne of Green Gables|L. M. Montgomery|children-ya,classics
Totto-chan|Tetsuko Kuroyanagi|children-ya,memoir-biography
"""

LANG_MAP = {
    "eng": "en",
    "vie": "vi",
    "fre": "fr",
    "fra": "fr",
    "ger": "de",
    "deu": "de",
    "spa": "es",
    "ita": "it",
    "jpn": "ja",
    "chi": "zh",
    "zho": "zh",
    "rus": "ru",
    "por": "pt",
    "kor": "ko",
    "swe": "sv",
    "nor": "no",
    "pol": "pl",
    "lat": "la",
    "ara": "ar",
    "heb": "he",
    "dut": "nl",
    "nld": "nl",
    "gre": "el",
}

MONTHS = {
    m: i
    for i, names in enumerate(
        [
            ("jan", "january"),
            ("feb", "february"),
            ("mar", "march"),
            ("apr", "april"),
            ("may",),
            ("jun", "june"),
            ("jul", "july"),
            ("aug", "august"),
            ("sep", "sept", "september"),
            ("oct", "october"),
            ("nov", "november"),
            ("dec", "december"),
        ],
        start=1,
    )
    for m in names
}


def fold(text: str) -> str:
    """Case/accent-insensitive comparison key ("Má̆t bié̂c" == "Mắt biếc")."""
    text = unicodedata.normalize("NFD", text or "").replace("đ", "d").replace("Đ", "D")
    text = "".join(ch for ch in text if not unicodedata.combining(ch))
    return re.sub(r"[^a-z0-9]+", " ", text.lower()).strip()


def pick_doc(docs: list[dict], title: str) -> dict | None:
    """Prefer the work whose title matches exactly; break ties by edition count."""
    exact = [d for d in docs if fold(d.get("title", "")) == fold(title)]
    pool = exact or docs[:1]
    return max(pool, key=lambda d: d.get("edition_count") or 0) if pool else None


# Manual corrections for known Open Library mismatches, applied after the build.
# "drop": the search matched the wrong work (study guide, adaptation, foreign
# edition) — better to omit than mislabel. Other keys override/clear a field
# when the source value is demonstrably wrong.
CORRECTIONS: dict[str, dict] = {
    "The Stranger, The Plague (Coles Notes)": {"drop": True},
    "Man SOM Hatar Kvinnor [The Girl with the Dragon Tattoo]": {"drop": True},
    "Man's Search for Meaning adapted for Young Adults": {"drop": True},
    "The Name of the Rose (Helen and Kurt Wolff Books)": {"title": "The Name of the Rose"},
    "War and Peace": {"published_date": ""},  # source edition lists an impossible 1845
    "Mistborn": {"page_count": None},  # median is skewed by omnibus editions
    "Murder on the Orient Express": {"isbn_13": ""},  # 977-prefix is an ISSN, not an ISBN
}


def apply_corrections(books: list[dict]) -> list[dict]:
    out = []
    for book in books:
        fix = next((v for k, v in CORRECTIONS.items() if book["title"].startswith(k[:40])), None)
        if fix and fix.get("drop"):
            continue
        if fix:
            book = {**book, **fix}
        out.append(book)
    return out


def get_json(path: str, params: dict | None = None) -> dict | None:
    url = BASE + path
    if params:
        url += "?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "application/json"})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=20) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except Exception as exc:  # noqa: BLE001 - dev tool; retry then give up
            print(f"  ! {url} failed ({exc}); attempt {attempt + 1}", file=sys.stderr)
            time.sleep(2 + attempt * 3)
    return None


def normalize_date(raw: str | None) -> str:
    """Return YYYY, YYYY-MM or YYYY-MM-DD without inventing missing parts."""
    if not raw:
        return ""
    s = raw.strip().lower().replace(",", " ")
    m = re.fullmatch(r"(\d{4})-(\d{2})-(\d{2})", s)
    if m:
        return s
    year = re.search(r"\b(1[0-9]{3}|20[0-9]{2})\b", s)
    if not year:
        return ""
    y = year.group(1)
    month = None
    for tok in re.findall(r"[a-z]+", s):
        if tok in MONTHS:
            month = MONTHS[tok]
            break
    if month is None:
        return y
    day = None
    for num in re.findall(r"\b(\d{1,2})\b", s):
        n = int(num)
        if 1 <= n <= 31:
            day = n
            break
    if day:
        return f"{y}-{month:02d}-{day:02d}"
    return f"{y}-{month:02d}"


def clean_isbn(values: list[str] | None, length: int) -> str:
    for v in values or []:
        digits = re.sub(r"[^0-9Xx]", "", v).upper()
        if len(digits) == length:
            return digits
    return ""


def description_text(work: dict | None) -> str:
    if not work:
        return ""
    d = work.get("description")
    if isinstance(d, dict):
        d = d.get("value")
    if not isinstance(d, str):
        return ""
    # Strip Open Library's trailing source/link sections and markdown links.
    d = re.split(r"\n-{3,}|\n\*\*\*|\(\[source\]", d)[0]
    d = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", d)
    d = re.sub(r"(\*{1,3}|_{2,3})(\S(?:.*?\S)?)\1", r"\2", d)  # **bold** / *em*
    d = re.sub(r"^\s{0,3}#{1,6}\s+", "", d, flags=re.M)
    d = d.replace("\r\n", "\n").strip()
    if len(d) > 1500:
        cut = d[:1500].rsplit(". ", 1)[0]
        d = cut + "."
    return d


def build() -> None:
    books: list[dict] = []
    misses: list[str] = []
    seen_works: set[str] = set()

    for line in [row for row in CURATED.strip().splitlines() if row.strip()]:
        parts = [p.strip() for p in line.split("|")]
        title, author, cats = parts[:3]
        search_author = parts[3] if len(parts) > 3 else author
        print(f"- {title} / {author}")
        res = get_json(
            "/search.json",
            {
                "title": title,
                "author": search_author,
                "limit": 10,
                "fields": "key,title,subtitle,author_name,cover_i,edition_count,"
                "cover_edition_key,number_of_pages_median,first_publish_year",
            },
        )
        time.sleep(0.4)
        docs = (res or {}).get("docs") or []
        doc = pick_doc(docs, title)
        if not doc:
            misses.append(f"{title} / {author}")
            continue
        work_key = doc["key"]  # "/works/OL...W"
        if work_key in seen_works:
            continue
        seen_works.add(work_key)

        edition = None
        if doc.get("cover_edition_key"):
            edition = get_json(f"/books/{doc['cover_edition_key']}.json")
            time.sleep(0.4)
        work = get_json(f"{work_key}.json")
        time.sleep(0.4)

        ed = edition or {}
        median = doc.get("number_of_pages_median")
        ed_pages = ed.get("number_of_pages")
        # An edition far from the work's median page count is likely an audiobook,
        # abridgement or box set: drop its edition-specific facts rather than show
        # an ISBN/publisher that doesn't match the page count we display.
        if median and ed_pages and not (0.6 * median <= ed_pages <= 1.6 * median):
            ed = {"covers": ed.get("covers")}
        cover_id = doc.get("cover_i") or (ed.get("covers") or [None])[0]
        languages = [LANG_MAP.get(lang["key"].rsplit("/", 1)[-1], "") for lang in ed.get("languages", [])]
        page_count = median or ed.get("number_of_pages")
        doc_title = doc.get("title") or title
        display_title = title if fold(doc_title) == fold(title) else doc_title

        books.append(
            {
                "source": "OPEN_LIBRARY",
                "external_id": work_key.rsplit("/", 1)[-1],
                "title": display_title,
                "subtitle": ed.get("subtitle") or doc.get("subtitle") or "",
                # Curated author: OL author lists also include translators/narrators.
                "authors": [author],
                "categories": [c.strip() for c in cats.split(",")],
                "description": description_text(work),
                "page_count": page_count if isinstance(page_count, int) and page_count > 0 else None,
                "language": next((lang for lang in languages if lang), ""),
                "publisher": (ed.get("publishers") or [""])[0],
                "published_date": normalize_date(ed.get("publish_date"))
                or (str(doc["first_publish_year"]) if doc.get("first_publish_year") else ""),
                "isbn_10": clean_isbn(ed.get("isbn_10"), 10),
                "isbn_13": clean_isbn(ed.get("isbn_13"), 13),
                "cover_url": f"https://covers.openlibrary.org/b/id/{cover_id}-L.jpg" if cover_id else "",
                "edition_key": doc.get("cover_edition_key") or "",
            }
        )

    books = apply_corrections(books)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "attribution": "Bibliographic metadata and cover images courtesy of Open Library (openlibrary.org).",
        "categories": [{"slug": k, "name": v} for k, v in CATEGORIES.items()],
        "books": books,
    }
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\nWrote {len(books)} books to {OUT}")
    if misses:
        print(f"Not found ({len(misses)}):")
        for m in misses:
            print("  ", m)


if __name__ == "__main__":
    if "--fix-only" in sys.argv:
        data = json.loads(OUT.read_text(encoding="utf-8"))
        data["books"] = apply_corrections(data["books"])
        OUT.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"Applied corrections: {len(data['books'])} books")
    else:
        build()
