# QA data

This repository contains no backup or record data files. The app
starts empty, and QA suites generate deterministic synthetic data in
memory with `qa/synthetic-fixtures.js` while tests run.

Generated labels are generic placeholders such as `Student 001`,
`Subject 01` and `Instructor 01`. They are not student or teacher
records, and generated backups are never written into the repository.

Any local `.cabackup`, spreadsheet, screenshot or export used for
manual testing stays outside the repository and is gitignored.
