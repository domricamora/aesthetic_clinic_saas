"""Build docs/manual-build/manual.html from docs/user-guide.md.

Run with: py -3 docs/manual-build/build.py
Then print the HTML to PDF with headless Chrome (see the report in the PR notes).
"""

import datetime
import pathlib

import markdown

HERE = pathlib.Path(__file__).resolve().parent
SOURCE = HERE.parent / "user-guide.md"
OUT = HERE / "manual.html"

CSS = """
@page { size: A4; margin: 18mm; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
body {
  font-family: "Segoe UI", Arial, sans-serif;
  font-size: 10.5pt;
  line-height: 1.55;
  color: #1F271B;
  background: #ffffff;
}
h1, h2, h3, h4 {
  font-family: Georgia, "Times New Roman", serif;
  color: #35422E;
  font-weight: normal;
  line-height: 1.25;
}
h2 {
  font-size: 18pt;
  margin: 0 0 10pt 0;
  padding-bottom: 6pt;
  border-bottom: 1px solid #CDC0B0;
  page-break-before: always;
  break-after: avoid;
}
h3 { font-size: 13pt; margin: 16pt 0 6pt 0; break-after: avoid; }
p { margin: 0 0 8pt 0; }
ul, ol { margin: 0 0 8pt 0; padding-left: 18pt; }
li { margin: 0 0 3pt 0; }
strong { color: #1F271B; font-weight: 600; }
code {
  font-family: Consolas, "Courier New", monospace;
  font-size: 9.5pt;
  background: #F4EFE7;
  padding: 0 3px;
}
hr { display: none; }
a { color: #35422E; text-decoration: none; }
table { border-collapse: collapse; width: 100%; margin: 0 0 10pt 0; }
th, td { border: 1px solid #CDC0B0; padding: 4pt 6pt; text-align: left; vertical-align: top; }
th { background: #F4EFE7; color: #35422E; }

.cover {
  height: 261mm;
  display: flex;
  flex-direction: column;
  justify-content: center;
  page-break-after: always;
}
.cover .kicker {
  font-family: "Segoe UI", Arial, sans-serif;
  font-size: 10pt;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #35422E;
  margin-bottom: 14pt;
}
.cover h1 {
  font-size: 34pt;
  margin: 0 0 14pt 0;
  border-top: 1px solid #CDC0B0;
  padding-top: 18pt;
}
.cover .subtitle { font-size: 13pt; color: #1F271B; margin: 0 0 28pt 0; }
.cover .date { font-size: 10.5pt; color: #35422E; }

.contents { page-break-after: always; }
.contents h2 {
  page-break-before: auto;
  border-bottom: 1px solid #CDC0B0;
}
.contents ul { list-style: none; padding-left: 0; margin: 0; }
.contents ul ul { padding-left: 16pt; }
.contents li { margin: 0 0 4pt 0; }
.contents > div > ul > li { margin-top: 8pt; font-family: Georgia, serif; color: #35422E; }
"""


def main() -> None:
    raw = SOURCE.read_text(encoding="utf-8")
    # The source h1 is replaced by the cover title.
    first, _, rest = raw.partition("\n")
    body_md = rest if first.startswith("# ") else raw

    md = markdown.Markdown(
        extensions=["toc", "tables", "sane_lists"],
        extension_configs={"toc": {"toc_depth": "2-3"}},
    )
    body = md.convert(body_md)
    toc = md.toc

    today = datetime.date.today()
    date_text = f"{today.day} {today:%B %Y}"

    html = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Aesthetic Clinic: staff manual</title>
<style>{CSS}</style>
</head>
<body>
<section class="cover">
  <div class="kicker">Staff manual</div>
  <h1>Aesthetic Clinic: staff manual</h1>
  <p class="subtitle">How to run the front desk, the till, stock, people and the books</p>
  <p class="date">{date_text}</p>
</section>
<nav class="contents">
  <h2>Contents</h2>
  {toc}
</nav>
<main>
{body}
</main>
</body>
</html>
"""
    OUT.write_text(html, encoding="utf-8")
    print(f"wrote {OUT}")


if __name__ == "__main__":
    main()
