# About Norg

**Norg** (short for *Note organiser*) is a study-notes app built around one idea: **write a note once, and find it from every angle it belongs to.**

## The problem

When studying a large subject, such as a cloud certification, one piece of information often belongs in several categories at once.

A note about an S3 lifecycle policy, for example, is about **storage**, but also about **cost saving**. A note on IAM roles relates to **security** and to **access management**.

With folders or a single long document, you have to choose one place for each note, or copy it into several places and keep the copies in sync. Neither works well. When you later want to review "everything about cost saving", the information is scattered.

## The idea

Notes are organised in a simple hierarchy, and **tagged** across it:

```
Subject: AWS                                   (broad)
 └─ Topic: S3                                  (a focus within the subject)
     ├─ Note: S3 overview                      [general]
     ├─ Note: File sharing with on-prem via S3 [onpremises, hybrid]
     └─ Note: S3 lifecycle for cost saving     [costsaving]
 └─ Topic: EC2
     └─ Note: Spot instances                   [costsaving, compute]
```

- **Subject**: a broad area of study, for example *AWS* or *Azure*.
- **Topic**: a focus within a subject, for example *S3*.
- **Note**: one narrow piece of knowledge, for example *S3 lifecycle for cost saving*.
- **Tag**: a label on a note. A note can have any number of tags.

## Two ways of working

1. **Entry mode:** create subjects, topics and notes, and tag the notes.
2. **Study mode:** read without editing. Either
   - pick a **tag** (for example `costsaving`) and see every note with that tag in the subject, grouped by topic, or
   - pick a **topic** and read all of its notes.

## Goals

- **Local first.** It runs on your own device and works offline.
- **Web and Android.** The same app runs in a desktop browser and as a standalone Android app.
- **Any subject.** It isn't tied to one exam or vendor.
- **Sharing later.** A hosted version may let users publish subjects for other signed-in users to read.

## Not planned for now

- Collaborative editing, comments, or copying other users' notes
- Notifications
- Tags that work across subjects (possible later, see [03_db_design.md](03_db_design.md))
