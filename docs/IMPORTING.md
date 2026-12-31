# Importing your history

Open the **Import** page (or just drop the files anywhere on the page). You get a preview of every change before anything is saved, with a switch between "fill empty fields only" (keeps what you have) and "overwrite", and an Undo after applying.

| From | What to choose | Becomes |
| --- | --- | --- |
| MyAnimeList | The `.xml` or `.xml.gz` export (anime and manga together) | Anime, Manga, Manhwa. Matched to AniList by MAL id |
| Playnite | A CSV from Library Exporter Advanced | Games, with playtime |
| Letterboxd | The CSV files from the export: `watched.csv`, `ratings.csv`, `diary.csv` and `watchlist.csv`, chosen together | Movies |
| Goodreads | `goodreads_library_export.csv` | Books |
| A spreadsheet or JSON backup | Use the Backup page | Any type |

## Letterboxd

On letterboxd.com, open Settings, then Import & Export, then **Export your data**. Unzip the file you receive (the importer cannot open `.zip` files), and choose the CSV files together. The more you include, the more you get:

- `watched.csv` makes the films **Finished**.
- `ratings.csv` gives your **score** (half stars from 0.5 to 5 become 1 to 10).
- `diary.csv` gives the **finish date** (the date you watched it), your **rewatches** (each extra diary row) and your **tags**. Without a ratings file, the newest diary rating is used as the score.
- `watchlist.csv` makes films **Planned**. A film in both the watchlist and the watched list is Finished.

Films are matched to your library by title and type, so a film called *Dune* never matches the book or the game of that name. Two films with the same title and different years stay separate rows.

## Goodreads

On goodreads.com, open My Books, then Import and export, then **Export Library**. Choose the CSV it produces.

- The **Exclusive Shelf** sets the status: `read` is Finished, `currently-reading` is In progress, `to-read` is Planned. A shelf named `dnf`, `did-not-finish`, `abandoned` or `dropped` is DNF, and `on-hold` or `paused` is On hold. Any other shelf is skipped, and the preview tells you so.
- **My Rating** (1 to 5 stars) becomes your score (2 to 10). No rating stays unrated.
- **Date Read** becomes the finish date.
- A title such as `Dune (Dune Chronicles, #1)` becomes the book *Dune* in the franchise *Dune Chronicles*.
- Your other shelves become tags, the author and your review go into the notes, and **Read Count** becomes your rewatches.

## If a file is not recognised

The importer reads the column names, so a file from another service is refused with a clear message instead of being guessed at. The two formats above were written from Letterboxd's and Goodreads' documented exports. If a real export is refused or looks wrong, open an issue and attach the first few rows with anything private removed.
