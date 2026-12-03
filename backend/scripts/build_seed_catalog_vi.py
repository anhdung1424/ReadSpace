"""Build the Vietnamese-edition seed catalog from Google Books.

Development-time tool. Output replaces apps/catalog/data/seed_books.json (the
previous file is kept as seed_books_openlibrary.json). The app never calls
Google Books at runtime and the API key never reaches the browser.

Every bibliographic field comes from the Google Books response. The curated list
below is only a set of *search queries* plus an editorial category choice and
the original title of translated works. A result is accepted only if:
  - volumeInfo.language == "vi",
  - it has an ISBN-13 with the Vietnam prefix 978-604,
  - its title matches the queried title and an author name token matches.

Setup: create a Google Cloud API key with the Books API enabled and put
GOOGLE_BOOKS_API_KEY=... in the repository .env (never commit it).

Usage (from backend/):
    uv run python scripts/build_seed_catalog_vi.py            # build + write
    uv run python scripts/build_seed_catalog_vi.py --dry-run  # report only
"""

from __future__ import annotations

import html
import json
import os
import re
import shutil
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import http_cache  # noqa: E402
from cover_colors import dominant_color  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "apps" / "catalog" / "data"
OUT = DATA / "seed_books.json"
ARCHIVE = DATA / "seed_books_openlibrary.json"
API = "https://www.googleapis.com/books/v1/volumes"
VN_ISBN_PREFIX = "978604"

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

# Vietnamese title | author (search) | category slugs | original title (translations only)
CURATED = """
Số đỏ|Vũ Trọng Phụng|vietnamese-literature,classics|
Giông tố|Vũ Trọng Phụng|vietnamese-literature,classics|
Tắt đèn|Ngô Tất Tố|vietnamese-literature,classics|
Bỉ vỏ|Nguyên Hồng|vietnamese-literature,classics|
Những ngày thơ ấu|Nguyên Hồng|vietnamese-literature,memoir-biography|
Chí Phèo|Nam Cao|vietnamese-literature,classics|
Sống mòn|Nam Cao|vietnamese-literature,classics|
Vang bóng một thời|Nguyễn Tuân|vietnamese-literature,classics|
Hà Nội băm sáu phố phường|Thạch Lam|vietnamese-literature,classics|
Gió đầu mùa|Thạch Lam|vietnamese-literature,classics|
Dế Mèn phiêu lưu ký|Tô Hoài|vietnamese-literature,children-ya|
Đất rừng phương Nam|Đoàn Giỏi|vietnamese-literature,children-ya|
Truyện Kiều|Nguyễn Du|vietnamese-literature,poetry,classics|
Nỗi buồn chiến tranh|Bảo Ninh|vietnamese-literature,literary-fiction|
Thời xa vắng|Lê Lựu|vietnamese-literature|
Bến không chồng|Dương Hướng|vietnamese-literature|
Cánh đồng bất tận|Nguyễn Ngọc Tư|vietnamese-literature|
Tuổi thơ dữ dội|Phùng Quán|vietnamese-literature,children-ya|
Nhật ký Đặng Thùy Trâm|Đặng Thùy Trâm|vietnamese-literature,memoir-biography,history|
Mắt biếc|Nguyễn Nhật Ánh|vietnamese-literature|
Tôi thấy hoa vàng trên cỏ xanh|Nguyễn Nhật Ánh|vietnamese-literature,children-ya|
Cho tôi xin một vé đi tuổi thơ|Nguyễn Nhật Ánh|vietnamese-literature,children-ya|
Cô gái đến từ hôm qua|Nguyễn Nhật Ánh|vietnamese-literature,children-ya|
Ngồi khóc trên cây|Nguyễn Nhật Ánh|vietnamese-literature|
Cây chuối non đi giày xanh|Nguyễn Nhật Ánh|vietnamese-literature,children-ya|
Muôn kiếp nhân sinh|Nguyên Phong|vietnamese-literature,philosophy|
Tuổi trẻ đáng giá bao nhiêu|Rosie Nguyễn|psychology-self|
Thơ thơ|Xuân Diệu|poetry,vietnamese-literature|
Lửa thiêng|Huy Cận|poetry,vietnamese-literature|
Kiêu hãnh và định kiến|Jane Austen|classics|Pride and Prejudice
Trại súc vật|George Orwell|classics|Animal Farm
1984|George Orwell|classics,science-fiction|Nineteen Eighty-Four
Giết con chim nhại|Harper Lee|classics|To Kill a Mockingbird
Gatsby vĩ đại|Fitzgerald|classics|The Great Gatsby
Đồi gió hú|Emily Brontë|classics|Wuthering Heights
Jane Eyre|Charlotte Brontë|classics|Jane Eyre
Tội ác và hình phạt|Dostoevsky|classics|Crime and Punishment
Anh em nhà Karamazov|Dostoevsky|classics,philosophy|The Brothers Karamazov
Anna Karenina|Tolstoy|classics|Anna Karenina
Chiến tranh và hòa bình|Tolstoy|classics,history|War and Peace
Những người khốn khổ|Victor Hugo|classics|Les Misérables
Nhà thờ Đức Bà Paris|Victor Hugo|classics|Notre-Dame de Paris
Bá tước Monte Cristo|Alexandre Dumas|classics|The Count of Monte Cristo
Ba chàng lính ngự lâm|Alexandre Dumas|classics|The Three Musketeers
Don Quixote|Cervantes|classics|Don Quixote
Frankenstein|Mary Shelley|classics,science-fiction|Frankenstein
Bức chân dung của Dorian Gray|Oscar Wilde|classics|The Picture of Dorian Gray
Trăm năm cô đơn|Gabriel García Márquez|classics,literary-fiction|One Hundred Years of Solitude
Tình yêu thời thổ tả|Gabriel García Márquez|literary-fiction|Love in the Time of Cholera
Ông già và biển cả|Hemingway|classics|The Old Man and the Sea
Chuông nguyện hồn ai|Hemingway|classics|For Whom the Bell Tolls
Chùm nho uất hận|Steinbeck|classics|The Grapes of Wrath
Thế giới mới tươi đẹp|Aldous Huxley|classics,science-fiction|Brave New World
Bắt trẻ đồng xanh|Salinger|classics|The Catcher in the Rye
Chúa ruồi|William Golding|classics|Lord of the Flies
Hoàng tử bé|Saint-Exupéry|classics,children-ya|The Little Prince
Người xa lạ|Albert Camus|classics,philosophy|L'Étranger
Hóa thân|Franz Kafka|classics|The Metamorphosis
Bà Bovary|Flaubert|classics|Madame Bovary
Cuốn theo chiều gió|Margaret Mitchell|classics|Gone with the Wind
Không gia đình|Hector Malot|classics,children-ya|Sans famille
Thép đã tôi thế đấy|Ostrovsky|classics|How the Steel Was Tempered
Đỏ và đen|Stendhal|classics|Le Rouge et le Noir
Suối nguồn|Ayn Rand|classics,philosophy|The Fountainhead
Hai vạn dặm dưới đáy biển|Jules Verne|classics,science-fiction|Twenty Thousand Leagues Under the Seas
Túp lều bác Tom|Harriet Beecher Stowe|classics|Uncle Tom's Cabin
Ruồi trâu|Voynich|classics|The Gadfly
Rừng Na Uy|Murakami|literary-fiction|Norwegian Wood
Kafka bên bờ biển|Murakami|literary-fiction|Kafka on the Shore
Biên niên ký chim vặn dây cót|Murakami|literary-fiction|The Wind-Up Bird Chronicle
Mãi đừng xa tôi|Kazuo Ishiguro|literary-fiction|Never Let Me Go
Klara và Mặt Trời|Kazuo Ishiguro|literary-fiction,science-fiction|Klara and the Sun
Người đua diều|Khaled Hosseini|literary-fiction|The Kite Runner
Ngàn mặt trời rực rỡ|Khaled Hosseini|literary-fiction|A Thousand Splendid Suns
Nhà giả kim|Paulo Coelho|literary-fiction|The Alchemist
Cuộc đời của Pi|Yann Martel|literary-fiction|Life of Pi
Kẻ trộm sách|Markus Zusak|literary-fiction|The Book Thief
Bóng hình của gió|Carlos Ruiz Zafón|literary-fiction,mystery-thriller|The Shadow of the Wind
Thư viện nửa đêm|Matt Haig|literary-fiction|The Midnight Library
Xa ngoài kia nơi loài tôm hát|Delia Owens|literary-fiction|Where the Crawdads Sing
Tên của đóa hồng|Umberto Eco|literary-fiction,mystery-thriller|The Name of the Rose
Cây cam ngọt của tôi|Vasconcelos|literary-fiction,children-ya|My Sweet Orange Tree
Totto-chan bên cửa sổ|Kuroyanagi|children-ya,memoir-biography|Totto-chan
Hai số phận|Jeffrey Archer|literary-fiction|Kane and Abel
Bố già|Mario Puzo|literary-fiction,mystery-thriller|The Godfather
Kokoro|Natsume Soseki|classics|Kokoro
Xứ tuyết|Kawabata|classics|Snow Country
Câu chuyện dòng sông|Hermann Hesse|classics,philosophy|Siddhartha
Chuyện con mèo dạy hải âu bay|Luis Sepúlveda|children-ya|
Xứ Cát|Frank Herbert|science-fiction|Dune
Tam thể|Lưu Từ Hân|science-fiction|The Three-Body Problem
Người về từ sao Hỏa|Andy Weir|science-fiction|The Martian
Trò chơi của Ender|Orson Scott Card|science-fiction|Ender's Game
Bí kíp quá giang vào Ngân Hà|Douglas Adams|science-fiction|The Hitchhiker's Guide to the Galaxy
Chuyện người tùy nữ|Margaret Atwood|science-fiction,literary-fiction|The Handmaid's Tale
Anh chàng Hobbit|Tolkien|fantasy,classics|The Hobbit
Chúa tể những chiếc nhẫn|Tolkien|fantasy|The Lord of the Rings
Harry Potter và Hòn đá Phù thủy|Rowling|fantasy,children-ya|Harry Potter and the Philosopher's Stone
Harry Potter và Phòng chứa Bí mật|Rowling|fantasy,children-ya|Harry Potter and the Chamber of Secrets
Biên niên sử Narnia|C. S. Lewis|fantasy,children-ya|The Chronicles of Narnia
Trò chơi vương quyền|George R. R. Martin|fantasy|A Game of Thrones
Tên của gió|Patrick Rothfuss|fantasy|The Name of the Wind
Circe|Madeline Miller|fantasy|Circe
Bài ca Achilles|Madeline Miller|fantasy,literary-fiction|The Song of Achilles
Đấu trường sinh tử|Suzanne Collins|children-ya,science-fiction|The Hunger Games
Người truyền ký ức|Lois Lowry|children-ya,science-fiction|The Giver
Charlie và nhà máy sô-cô-la|Roald Dahl|children-ya|Charlie and the Chocolate Factory
Matilda|Roald Dahl|children-ya|Matilda
Charlotte và Wilbur|E. B. White|children-ya,classics|Charlotte's Web
Anne tóc đỏ dưới chái nhà xanh|Montgomery|children-ya,classics|Anne of Green Gables
Thế giới của Sophie|Jostein Gaarder|philosophy,children-ya|Sophie's World
Chó săn của dòng họ Baskerville|Conan Doyle|mystery-thriller,classics|The Hound of the Baskervilles
Án mạng trên chuyến tàu tốc hành Phương Đông|Agatha Christie|mystery-thriller|Murder on the Orient Express
Mười người da đen nhỏ|Agatha Christie|mystery-thriller|And Then There Were None
Cô gái mất tích|Gillian Flynn|mystery-thriller|Gone Girl
Cô gái có hình xăm rồng|Stieg Larsson|mystery-thriller|The Girl with the Dragon Tattoo
Mật mã Da Vinci|Dan Brown|mystery-thriller|The Da Vinci Code
Thiên thần và ác quỷ|Dan Brown|mystery-thriller|Angels & Demons
Rebecca|Daphne du Maurier|mystery-thriller,classics|Rebecca
Bệnh nhân câm lặng|Alex Michaelides|mystery-thriller|The Silent Patient
Phía sau nghi can X|Higashino Keigo|mystery-thriller|The Devotion of Suspect X
Bạch dạ hành|Higashino Keigo|mystery-thriller|
Điều kỳ diệu của tiệm tạp hóa Namiya|Higashino Keigo|literary-fiction|The Miracles of the Namiya General Store
Máu lạnh|Truman Capote|history,mystery-thriller|In Cold Blood
Sapiens: Lược sử loài người|Yuval Noah Harari|history,science|Sapiens
Homo Deus: Lược sử tương lai|Yuval Noah Harari|history,science|Homo Deus
21 bài học cho thế kỷ 21|Yuval Noah Harari|history,philosophy|21 Lessons for the 21st Century
Súng, vi trùng và thép|Jared Diamond|history,science|Guns, Germs, and Steel
Nhật ký Anne Frank|Anne Frank|memoir-biography,history|The Diary of a Young Girl
Đi tìm lẽ sống|Viktor Frankl|psychology-self,memoir-biography|Man's Search for Meaning
Được học|Tara Westover|memoir-biography|Educated
Chất Michelle|Michelle Obama|memoir-biography|Becoming
Steve Jobs|Walter Isaacson|memoir-biography,business|Steve Jobs
Lược sử thời gian|Stephen Hawking|science|A Brief History of Time
Vũ trụ|Carl Sagan|science|Cosmos
Gen vị kỷ|Richard Dawkins|science|The Selfish Gene
Gen: Một lịch sử mật thiết|Siddhartha Mukherjee|science|The Gene
Hoàng đế của mọi bệnh tật|Siddhartha Mukherjee|science,history|The Emperor of All Maladies
Mùa xuân vắng lặng|Rachel Carson|science|Silent Spring
Tại sao chúng ta ngủ|Matthew Walker|science,psychology-self|Why We Sleep
Lược sử vạn vật|Bill Bryson|science|A Short History of Nearly Everything
Tư duy nhanh và chậm|Daniel Kahneman|psychology-self,science|Thinking, Fast and Slow
Atomic Habits|James Clear|psychology-self|Atomic Habits
Làm ra làm chơi ra chơi|Cal Newport|psychology-self,business|Deep Work
Sức mạnh của thói quen|Charles Duhigg|psychology-self|The Power of Habit
Hướng nội|Susan Cain|psychology-self|Quiet
Tâm lý học thành công|Carol Dweck|psychology-self|Mindset
Đắc nhân tâm|Dale Carnegie|psychology-self,business|How to Win Friends and Influence People
7 thói quen hiệu quả|Stephen Covey|psychology-self,business|The 7 Habits of Highly Effective People
Dám bị ghét|Kishimi Ichiro|psychology-self,philosophy|The Courage to Be Disliked
Nghĩ giàu và làm giàu|Napoleon Hill|business,psychology-self|Think and Grow Rich
Suy tưởng|Marcus Aurelius|philosophy,classics|Meditations
Zarathustra đã nói như thế|Nietzsche|philosophy,classics|Thus Spoke Zarathustra
Huyền thoại Sisyphus|Albert Camus|philosophy|The Myth of Sisyphus
Đạo đức kinh|Lão Tử|philosophy,classics|Tao Te Ching
Binh pháp Tôn Tử|Tôn Tử|philosophy,history|The Art of War
Không đến một|Peter Thiel|business|Zero to One
Khởi nghiệp tinh gọn|Eric Ries|business|The Lean Startup
Từ tốt đến vĩ đại|Jim Collins|business|Good to Great
Cha giàu cha nghèo|Kiyosaki|business|Rich Dad Poor Dad
Tâm lý học về tiền|Morgan Housel|business,psychology-self|The Psychology of Money
Kinh tế học hài hước|Steven Levitt|business,science|Freakonomics
Gã nghiện giày|Phil Knight|business,memoir-biography|Shoe Dog
Nhà đầu tư thông minh|Benjamin Graham|business|The Intelligent Investor
Lá cỏ|Walt Whitman|poetry,classics|Leaves of Grass
Nhà tiên tri|Kahlil Gibran|poetry,philosophy|The Prophet
Thơ Dâng|Tagore|poetry,classics|Gitanjali
"""


def load_api_key() -> str:
    key = os.environ.get("GOOGLE_BOOKS_API_KEY", "")
    env = ROOT.parent / ".env"
    if not key and env.exists():
        for line in env.read_text(encoding="utf-8").splitlines():
            if line.startswith("GOOGLE_BOOKS_API_KEY="):
                key = line.split("=", 1)[1].strip()
    return key


def fold(text: str) -> str:
    text = unicodedata.normalize("NFD", text or "").replace("đ", "d").replace("Đ", "D")
    text = "".join(ch for ch in text if not unicodedata.combining(ch))
    return re.sub(r"[^a-z0-9]+", " ", text.lower()).strip()


class QuotaExhausted(RuntimeError):
    pass


_consecutive_429 = 0


def get_json(params: dict) -> dict:
    """Google Books request with an on-disk cache; aborts clearly if the quota is spent."""
    global _consecutive_429
    url = API + "?" + urllib.parse.urlencode(params)
    cached = http_cache.get(url)
    if cached is not None:
        return cached
    for attempt in range(3):
        try:
            with urllib.request.urlopen(url, timeout=25) as resp:
                body = json.loads(resp.read().decode("utf-8"))
            _consecutive_429 = 0
            http_cache.put(url, body)
            return body
        except urllib.error.HTTPError as exc:
            if exc.code in (429, 503):
                _consecutive_429 += 1
                if _consecutive_429 >= 6:
                    raise QuotaExhausted(
                        "Google Books keeps answering 429 (quota exhausted?). "
                        "Re-run later: answers already fetched are cached."
                    ) from exc
                time.sleep(4 * (attempt + 1))
                continue
            print(f"  ! HTTP {exc.code}: {exc.read()[:200]!r}", file=sys.stderr)
            return {}
        except Exception as exc:  # noqa: BLE001 - dev tool
            print(f"  ! {exc}", file=sys.stderr)
            time.sleep(3)
    return {}


def strip_markdown(text: str) -> str:
    """Plain text from lightly formatted provider descriptions (**bold**, *em*, # headings, [links](...))."""
    text = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", text or "")
    text = re.sub(r"(\*{1,3}|_{2,3})(\S(?:.*?\S)?)\1", r"\2", text)
    text = re.sub(r"^\s{0,3}#{1,6}\s+", "", text, flags=re.M)
    return text


def clean_description(text: str) -> str:
    text = re.sub(r"<\s*br\s*/?>|</p>", "\n", text or "", flags=re.I)
    text = html.unescape(re.sub(r"<[^>]+>", "", text))
    text = strip_markdown(text)
    text = re.sub(r"\n{3,}", "\n\n", text).strip()
    if len(text) > 1500:
        text = text[:1500].rsplit(". ", 1)[0] + "."
    return text


def normalize_date(raw: str) -> str:
    m = re.match(r"^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?", raw or "")
    if not m:
        return ""
    return "-".join(p for p in m.groups() if p)


def vn_isbn(info: dict) -> tuple[str, str]:
    isbn13 = isbn10 = ""
    for ident in info.get("industryIdentifiers", []):
        value = re.sub(r"[^0-9X]", "", ident.get("identifier", "").upper())
        if ident.get("type") == "ISBN_13":
            isbn13 = value
        elif ident.get("type") == "ISBN_10":
            isbn10 = value
    return (isbn13 if isbn13.startswith(VN_ISBN_PREFIX) else ""), isbn10


def cover_url(volume_id: str, info: dict) -> str:
    if not info.get("imageLinks"):
        return ""
    # Larger rendition of the same front cover; served over HTTPS.
    return f"https://books.google.com/books/content?id={volume_id}&printsec=frontcover&img=1&zoom=1&fife=w480"


def accept(item: dict, title: str, author: str) -> tuple[bool, int]:
    info = item.get("volumeInfo", {})
    if info.get("language") != "vi":
        return False, 0
    isbn13, _ = vn_isbn(info)
    if not isbn13:
        return False, 0
    got = fold(" ".join(filter(None, [info.get("title"), info.get("subtitle")])))
    want = fold(title)
    if want not in got and fold(info.get("title", "")) not in want:
        return False, 0
    author_tokens = {t for t in fold(author).split() if len(t) > 2}
    got_authors = fold(" ".join(info.get("authors", [])))
    if author_tokens and not any(t in got_authors.split() for t in author_tokens):
        return False, 0
    score = 4 * bool(info.get("imageLinks")) + 2 * bool(info.get("pageCount")) + bool(info.get("description"))
    return True, score


def build(dry_run: bool) -> None:
    key = load_api_key()
    if not key:
        sys.exit("GOOGLE_BOOKS_API_KEY is not set (add it to the repository .env).")

    books, misses, seen = [], [], set()
    rows = [r for r in CURATED.strip().splitlines() if r.strip()]
    for row in rows:
        title, author, cats, original = (p.strip() for p in (row.split("|") + [""])[:4])
        print(f"- {title} / {author}")
        res = get_json(
            {
                "q": f'intitle:"{title}" inauthor:{author.split()[-1]}',
                "langRestrict": "vi",
                "printType": "books",
                "maxResults": 20,
                "key": key,
            }
        )
        best = None
        for item in res.get("items", []):
            ok, score = accept(item, title, author)
            if ok and (best is None or score > best[0]):
                best = (score, item)
        time.sleep(0.35)
        if not best:
            misses.append(f"{title} / {author}")
            continue
        item = best[1]
        if item["id"] in seen:
            continue
        seen.add(item["id"])
        info = item["volumeInfo"]
        isbn13, isbn10 = vn_isbn(info)
        cover = cover_url(item["id"], info)
        books.append(
            {
                "source": "GOOGLE_BOOKS",
                "external_id": item["id"],
                "title": info.get("title", title).strip(),
                "subtitle": (info.get("subtitle") or "").strip(),
                "original_title": original,
                "authors": (info.get("authors") or [author])[:3],
                "categories": [c.strip() for c in cats.split(",") if c.strip()],
                "description": clean_description(info.get("description", "")),
                "page_count": info.get("pageCount") or None,
                "language": "vi",
                "publisher": (info.get("publisher") or "").strip(),
                "published_date": normalize_date(info.get("publishedDate", "")),
                "isbn_10": isbn10 if len(isbn10) == 10 else "",
                "isbn_13": isbn13,
                "cover_url": cover,
                "cover_color": dominant_color(cover) if cover and not dry_run else "",
            }
        )

    print(f"\nAccepted {len(books)} / {len(rows)}; covers: {sum(1 for b in books if b['cover_url'])}")
    if misses:
        print(f"No verified Vietnamese edition ({len(misses)}):")
        for m in misses:
            print("  ", m)
    if dry_run:
        report = Path(__file__).with_name("build_vi_report.json")
        report.write_text(json.dumps(books, ensure_ascii=False, indent=1), encoding="utf-8")
        print(f"Dry run: details written to {report.name} (not committed)")
        return
    if OUT.exists() and not ARCHIVE.exists():
        shutil.copy(OUT, ARCHIVE)
    payload = {
        "attribution": "Bibliographic metadata and cover images courtesy of Google Books.",
        "categories": [{"slug": k, "name": v} for k, v in CATEGORIES.items()],
        "books": books,
    }
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Wrote {OUT} (previous catalog archived at {ARCHIVE.name})")


if __name__ == "__main__":
    build(dry_run="--dry-run" in sys.argv)
