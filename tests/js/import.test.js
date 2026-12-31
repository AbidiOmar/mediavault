const path = require('path');
const fs = require('fs');
const src = fs.readFileSync(path.join(__dirname, '..', '..', 'static') + '/app.js', 'utf8');
const a = src.indexOf('function csvRows(text){'), b = src.indexOf('/* ---- AniList lookup by MAL id');
const block = src.slice(a, b) + '\n' + src.slice(src.indexOf('async function impSniff'), src.indexOf('async function importFiles'));
const foldLine = src.split('\n').find(l => l.startsWith('const foldT=')), mangaLine = src.split('\n').find(l => l.startsWith('const MANGAISH='));
const realDayLine = src.split('\n').find(l => l.startsWith('function realDay('));
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const api = new Function(`
  ${foldLine}
  const normT = s => foldT(s);
  ${mangaLine}
  ${realDayLine}
  const norm = e => ({ id: e.id || 'new-' + Math.random().toString(36).slice(2, 6), ...e });
  const DOMParser = class {};
  ${block}
  return { csvRows, parseLetterboxd, mergeLetterboxd, parseGoodreads, impBuild, impEntryFrom, impSniff, impApplyDiff };
`)();

// ---------- sample exports (written from the documented formats; real files may differ in small ways) ----------
const LB_WATCHED = 'Date,Name,Year,Letterboxd URI\n2023-01-14,Spirited Away,2001,https://boxd.it/2a8O\n2023-02-02,"Everything Everywhere All at Once",2022,https://boxd.it/lX0e\n2023-03-05,Amélie,2001,https://boxd.it/1Wvk\n2023-03-06,"Dune",1984,https://boxd.it/aaaa\n2023-03-07,"Dune",2021,https://boxd.it/bbbb\n';
const LB_RATINGS = 'Date,Name,Year,Letterboxd URI,Rating\n2023-01-14,Spirited Away,2001,https://boxd.it/2a8O,5\n2023-02-02,"Everything Everywhere All at Once",2022,https://boxd.it/lX0e,4.5\n2023-03-05,Amélie,2001,https://boxd.it/1Wvk,3.5\n';
const LB_DIARY = 'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date\n2023-01-14,Spirited Away,2001,https://boxd.it/2a8O,4,No,"cinema, ghibli",2023-01-13\n2024-05-01,Spirited Away,2001,https://boxd.it/2a8O,5,Yes,ghibli,2024-04-30\n2023-02-02,"Everything Everywhere All at Once",2022,https://boxd.it/lX0e,,No,,2023-02-02\n2023-09-09,Dune,2021,https://boxd.it/bbbb,3,No,,2023-09-08\n2023-09-10,Not A Real Day,2020,https://boxd.it/cccc,2,No,,2023-02-31\n';
const LB_WATCHLIST = 'Date,Name,Year,Letterboxd URI\n2024-01-01,Perfect Days,2023,https://boxd.it/dddd\n2024-01-02,Spirited Away,2001,https://boxd.it/2a8O\n';
const GR = '\uFEFFBook Id,Title,Author,Author l-f,Additional Authors,ISBN,ISBN13,My Rating,Average Rating,Publisher,Binding,Number of Pages,Year Published,Original Publication Year,Date Read,Date Added,Bookshelves,Bookshelves with positions,Exclusive Shelf,My Review,Spoiler,Private Notes,Read Count,Owned Copies\r\n' +
 '1,"Dune (Dune Chronicles, #1)",Frank Herbert,"Herbert, Frank",,"=""0441172717""","=""9780441172719""",5,4.27,Ace,Paperback,604,2005,1965,2020/05/12,2019/12/01,"favorites, sci-fi","favorites (#1), sci-fi (#2)",read,"A masterpiece,<br/>with a &quot;twist&quot; &amp; more.",,,2,1\r\n' +
 '2,The Hobbit,J.R.R. Tolkien,"Tolkien, J.R.R.",,"=""""","=""""",0,4.28,Houghton,Hardcover,366,2002,1937,,2020/01/01,,,to-read,,,,0,0\r\n' +
 '3,"Gone Girl, Part 2",Gillian Flynn,"Flynn, Gillian",,,,3,4.1,Crown,Kindle Edition,415,2012,2012,2021/03,2021/01/01,"thrillers",,currently-reading,,,,1,0\r\n' +
 '4,Some Dropped Book,A. Writer,"Writer, A.",,,,2,3.0,X,Paperback,200,2010,2010,,2021/01/01,dnf,,dnf,"Too slow, honestly.",,,1,0\r\n' +
 '5,Weird Shelf Book,B. Writer,"Writer, B.",,,,0,3.0,X,Paperback,100,2010,2010,,2021/01/01,mystery-shelf,,mystery-shelf,,,,0,0\r\n';

// ---------- csvRows ----------
let t = api.csvRows(GR);
ok(t.length === 6 && t[0][0] === 'Book Id' && t[1].length === 24, 'csv: BOM, CRLF and a 24-column header are read: ' + t.length + ' rows');
ok(t[1][19] === 'A masterpiece,<br/>with a &quot;twist&quot; &amp; more.', 'csv: a comma inside a quoted field survives');
ok(api.csvRows('a,b\n"He said ""hi""",2\n')[1][0] === 'He said "hi"', 'csv: doubled quotes inside a quoted field become one quote');

// ---------- Letterboxd ----------
const w = api.parseLetterboxd(LB_WATCHED, 'watched.csv'), r = api.parseLetterboxd(LB_RATINGS, 'ratings.csv'), d = api.parseLetterboxd(LB_DIARY, 'diary.csv'), l = api.parseLetterboxd(LB_WATCHLIST, 'watchlist.csv');
ok([w.kind, r.kind, d.kind, l.kind].join() === 'watched,ratings,diary,watchlist', 'letterboxd: each file kind is recognised: ' + [w.kind, r.kind, d.kind, l.kind]);
ok(r.rows.find(x => x.title === 'Spirited Away').score === 10 && r.rows.find(x => x.title === 'Amélie').score === 7 && r.rows[1].score === 9, 'letterboxd: stars become 1 to 10 (5 -> 10, 4.5 -> 9, 3.5 -> 7)');
ok(d.rows.find(x => x.title === 'Not A Real Day').watched === '', 'letterboxd: an impossible date is dropped');
let threw = false; try { api.parseLetterboxd('Title,Author\nx,y\n', 'a.csv') } catch (e) { threw = /Not a Letterboxd export/.test(e.message) } ok(threw, 'letterboxd: another CSV is refused with a clear message');
const films = api.mergeLetterboxd([w, r, d, l]), by = n => films.filter(f => f.title === n);
const sa = by('Spirited Away')[0];
ok(films.length === 7, 'merge: seven films (the two Dunes stay apart): ' + films.map(f => f.title + f.year));
ok(sa.status === 'Finished' && sa.score === 10 && sa.finished === '2024-04-30' && sa.repeats === 1, 'merge: a watched and watchlisted film is Finished; the ratings file wins for the score; the newest diary date is the finish; two diary rows make one rewatch: ' + JSON.stringify([sa.status, sa.score, sa.finished, sa.repeats]));
ok(sa.tags.join() === 'cinema,ghibli', 'merge: diary tags are combined without repeats');
ok(by('Dune').length === 2 && by('Dune').find(f => f.year === 2021).score === 6 && by('Dune').find(f => f.year === 1984).score === null, 'merge: with no ratings file the newest diary rating is used, and unrated stays unrated');
ok(by('Perfect Days')[0].status === 'Planned' && by('Perfect Days')[0].score === null, 'merge: a watchlist-only film is Planned');
ok(api.mergeLetterboxd([w]).every(f => f.status === 'Finished' && f.score === null && f.finished === ''), 'merge: the watched file alone gives Finished films with no score or date');

// ---------- Goodreads ----------
const books = api.parseGoodreads(GR), bk = n => books.find(x => x.title === n);
ok(books.length === 5, 'goodreads: five books');
const dune = bk('Dune');
ok(dune && dune.series === 'Dune Chronicles' && dune.status === 'Finished' && dune.score === 10 && dune.finished === '2020-05-12' && dune.pages === 604 && dune.times === 1, 'goodreads: series split off the title, read = Finished, 5 stars = 10, date 2020/05/12 = 2020-05-12, read twice = one repeat: ' + JSON.stringify(dune));
ok(dune.tags.join() === 'favorites,sci-fi' && dune.notes === 'by Frank Herbert\n\nA masterpiece,\nwith a "twist" & more.', 'goodreads: custom shelves become tags (not read/to-read), the author and the review (tags stripped, entities decoded) become notes: ' + JSON.stringify(dune.notes));
ok(bk('The Hobbit').status === 'Planned' && bk('The Hobbit').score === null && bk('The Hobbit').finished === '', 'goodreads: to-read is Planned, 0 stars is unrated');
ok(bk('Gone Girl, Part 2').status === 'In progress' && bk('Gone Girl, Part 2').finished === '' && bk('Gone Girl, Part 2').title === 'Gone Girl, Part 2', 'goodreads: currently-reading is In progress; a comma in a title is not a series; a month-only date is ignored');
ok(bk('Some Dropped Book').status === 'DNF' && bk('Weird Shelf Book').status === '' && bk('Weird Shelf Book').rawStatus === 'mystery-shelf', 'goodreads: a dnf shelf is DNF; an unknown shelf is left unmapped');
threw = false; try { api.parseGoodreads('Name,Year\nx,1\n') } catch (e) { threw = /Not a Goodreads export/.test(e.message) } ok(threw, 'goodreads: another CSV is refused with a clear message');
ok(api.parseGoodreads('Title,Exclusive Shelf\nOnly Two Columns,read\n')[0].status === 'Finished', 'goodreads: missing optional columns are fine');

// ---------- the plan ----------
const lib = [
  { id: 'L1', title: 'Spirited Away', type: 'Movie', status: 'Planned', score: '', progress: '', tags: [], notes: '' },
  { id: 'L2', title: 'Amélie', type: 'Movie', status: 'Finished', score: 9, progress: '', tags: [], notes: '' },
  { id: 'B1', title: 'Dune', type: 'Book', status: 'In progress', score: '', progress: '', tags: [], notes: '' },
  { id: 'B2', title: 'The Hobbit: There and Back Again', type: 'Book', status: 'Planned', score: '', progress: '', tags: [], notes: '' },
  { id: 'G1', title: 'Dune', type: 'Game', status: 'Planned', score: '', tags: [] },
];
const opts = { mode: 'fill', played: 'On hold', notPlayed: false, time: true };
const plan = api.impBuild([...films, ...books], {}, lib, opts), pl = (title, type) => plan.find(p => p.title === title && (!type || p.type === type));
ok(pl('Spirited Away').action === 'update' && pl('Spirited Away').target.id === 'L1', 'plan: a Planned library film is updated, matched by title');
const ch = pl('Spirited Away').changes.map(c => c.k + '=' + c.to).join();
ok(/status=Finished/.test(ch) && /score=10/.test(ch) && /finished=2024-04-30/.test(ch) && /repeats=1/.test(ch), 'plan: it gets status, score, finish date and rewatches: ' + ch);
ok(pl('Amélie').action === 'kept' && pl('Amélie').kept.some(c => c.k === 'score'), 'plan: your own 9 stays, and the plan says it was kept: ' + pl('Amélie').action);
ok(pl('Everything Everywhere All at Once').action === 'new' && pl('Everything Everywhere All at Once').type === 'Movie', 'plan: an unknown film is new');
ok(plan.filter(p => p.title === 'Dune' && p.type === 'Movie').length === 2 && plan.filter(p => p.title === 'Dune' && p.type === 'Movie').every(p => p.action === 'new'), 'plan: a film called Dune never matches the book or the game of that name');
ok(pl('Dune', 'Book').target.id === 'B1' && pl('Dune', 'Book').action === 'update', 'plan: the book Dune matches the library book, not the game');
ok(pl('The Hobbit').action === 'maybe' && pl('The Hobbit').maybe.id === 'B2', 'plan: a close title is a possible duplicate, not a silent match');
ok(pl('Weird Shelf Book').action === 'skip' && /unknown shelf/.test(pl('Weird Shelf Book').notes.join()), 'plan: an unknown shelf is skipped with a reason');
const two = api.impBuild([{ ...books[0] }, { ...books[0] }], {}, lib, opts); ok(two[0].action === 'update' && two[1].action === 'skip' && /earlier row/.test(two[1].notes.join()), 'plan: the same library title twice in one import is updated once');
const over = api.impBuild(films.filter(f => f.title === 'Amélie'), {}, lib, { ...opts, mode: 'over' }); ok(over[0].action === 'update' && over[0].changes.some(c => c.k === 'score' && c.to === 7), 'plan: overwrite mode takes the imported score');
const e = api.impEntryFrom(pl('Everything Everywhere All at Once')); ok(e.title === 'Everything Everywhere All at Once' && e.type === 'Movie' && e.status === 'Finished' && e.score === 9 && e.repeats === 0, 'entry: a new film is built with type, status and score: ' + JSON.stringify([e.type, e.status, e.score]));
const nb = api.impEntryFrom(pl('Gone Girl, Part 2')); ok(nb.type === 'Book' && nb.status === 'In progress' && nb.score === 6 && nb.notes === 'by Gillian Flynn' && nb.tags.join() === 'thrillers', 'entry: a new book carries its notes and shelf tags');
const nd = api.impEntryFrom(pl('Dune', 'Book')) ; ok(nd.type === 'Book', 'entry: type is Book');
const nz = api.impBuild([books[0]], {}, [], opts); const ne = api.impEntryFrom(nz[0]); ok(ne.franchise === 'Dune Chronicles' && ne.progress === '604 pages' && ne.finished === '2020-05-12' && ne.repeats === 1, 'entry: series becomes the franchise, the finish date and rewatches are kept: ' + JSON.stringify([ne.franchise, ne.finished, ne.repeats]));
const nh = api.impEntryFrom(api.impBuild([bk('The Hobbit')], {}, [], opts)[0]); ok(nh.status === 'Planned' && nh.progress === '366 pages' && nh.score === '', 'entry: a to-read book shows its length');

// ---------- recognising the files ----------
const file = (name, text) => ({ name, arrayBuffer: async () => new TextEncoder().encode(text).buffer });
(async () => {
  const kinds = await Promise.all([file('watched.csv', LB_WATCHED), file('diary.csv', LB_DIARY), file('goodreads_library_export.csv', GR), file('export.zip', 'PK'), file('Games.csv', 'Name,Completion Status,Time Played\nHades,Completed,100\n'), file('mal.xml', '<?xml version="1.0"?><myanimelist></myanimelist>'), file('library.csv', 'Title,Type\nx,y\n'), file('data.json', '{}')].map(f => api.impSniff(f)));
  ok(kinds.join() === 'letterboxd,letterboxd,goodreads,zip,playnite,mal,,', 'sniff: each file type is recognised and others are left to the existing importer: ' + kinds.join('|'));
})();
