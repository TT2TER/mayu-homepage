"""Create the homepage subset with fontTools and Brotli."""
import argparse
from html.parser import HTMLParser
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont


class HeadingText(HTMLParser):
    def __init__(self):
        super().__init__()
        self.in_navigation = False
        self.capture = None
        self.labels = []
        self.parts = []

    def handle_starttag(self, tag, attributes):
        attributes = dict(attributes)
        if tag == "nav":
            self.in_navigation = attributes.get("aria-label") == "Main navigation"
        if (self.in_navigation and tag == "a") or (
            tag in {"h2", "h3"}
            and "classico-heading" in attributes.get("class", "").split()
        ):
            self.capture = tag
            self.parts = []

    def handle_endtag(self, tag):
        if tag == self.capture:
            self.labels.append(" ".join("".join(self.parts).split()))
            self.capture = None
        if tag == "nav":
            self.in_navigation = False

    def handle_data(self, data):
        if self.capture:
            self.parts.append(data)


def main():
    assets = Path(__file__).resolve().parent
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("html", type=Path, help="Homepage HTML before or after the build")
    options = parser.parse_args()
    headings = HeadingText()
    headings.feed(options.html.read_text(encoding="utf-8"))
    if not headings.labels:
        parser.error("No Classico labels were found in the supplied homepage")
    characters = set("".join(headings.labels))
    with TTFont(assets / "URWClassico-Bold.ttf", recalcTimestamp=False) as font:
        missing = characters - {chr(codepoint) for codepoint in font.getBestCmap()}
        if missing:
            parser.error(f"Classico is missing: {''.join(sorted(missing))}")
        font_options = subset.Options()
        font_options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
        subsetter = subset.Subsetter(options=font_options)
        subsetter.populate(text="".join(sorted(characters)))
        subsetter.subset(font)
        font["name"].setName(
            "Homepage heading subset by Codex, 2026-12-06. See URWClassico-NOTICE.txt.",
            10, 3, 1, 0x409,
        )
        font.flavor = "woff2"
        result = assets / "URWClassico-Bold-subset.woff2"
        font.save(result)
    print(f"{len(headings.labels)} labels, {len(characters)} characters, {result.stat().st_size} bytes")


if __name__ == "__main__":
    main()
