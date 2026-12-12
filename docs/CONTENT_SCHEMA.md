# Content schema (one JSON file per unit)

File: `app/content/raw/<book>_u<NN>.json` where book is `b1`, `b2`, `b3` and NN is `00` for Starter, `01`..`15`.

```jsonc
{
  "id": "b1-u01",
  "book": "b1",                 // b1 = Family and Friends 1 (British, Class Book)
                                // b2 = Family and Friends 2 (American edition, Student Book)
                                // b3 = Family and Friends 3 (British, Workbook)
  "unit": 1,                    // 0 = Starter
  "title": "What's this?",      // exact unit title from the book
  "titleTr": "Bu ne?",
  "topic": "School things",     // topic from the scope & sequence
  "topicTr": "Okul eşyaları",
  "pages": [8, 15],             // BOOK page numbers (printed numbers, not PDF index)
  "pdfPages": [9, 16],          // PDF page index (1-based) of the same pages
  "objectives": [               // 3-5 short learning goals, child-level ("I can ...")
    { "en": "I can name school things.", "tr": "Okul eşyalarının adlarını söyleyebilirim." }
  ],

  // VOCABULARY - every target word the unit teaches (Lesson 1 words, Lesson 3 words, extra words in skills lessons).
  // Use British spelling for b1/b3 (rubber, colour) and American spelling for b2 (eraser, color) exactly as the book does.
  "words": [
    {
      "en": "pen",              // as printed in the book, lower case unless proper noun / days / months
      "tr": "tükenmez kalem",   // natural Turkish a 7-10 year-old Turkish child would use
      "emoji": "🖊️",            // ONE emoji that clearly pictures the word, or "" if none fits well
      "ex": "This is a pen.",   // short, simple example sentence using ONLY language the child already knows at this point
      "exTr": "Bu bir tükenmez kalem.",
      "lesson": 1,              // book lesson where the word is introduced (1 or 3 usually; 5/6 for skills words)
      "src": "book"             // "book" = from the book's word lists; "extra" = useful extra word you added (keep extras rare)
    }
  ],

  // KEY SENTENCES / EXPRESSIONS the unit teaches (from the story, grammar box, song chorus, speaking tasks).
  // 6-12 items. Short, useful, reusable. These may be the book's own short model sentences (grammar boxes like "What's this? It's a pen.").
  "sentences": [
    { "en": "What's this?", "tr": "Bu ne?" },
    { "en": "It's a pen.", "tr": "Bu bir kalem." }
  ],

  // GRAMMAR - one entry per grammar point in the unit's grammar lesson(s).
  "grammar": [
    {
      "id": "b1-u01-g1",
      "title": "What's this? It's a ...",
      "explainTr": "Bir şeyin ne olduğunu sormak için 'What's this?' deriz. Cevap: 'It's a ...'",   // 1-3 very short child-friendly sentences, no grammar jargon
      "explainAr": "نسأل عن الشيء بـ What's this? والجواب It's a ...",                            // same, Arabic, for parents
      "rule": "What's = What is · It's = It is",   // tiny formula shown on screen (from book's 'Let's learn' box if present)
      "examples": [                 // 3-5 examples; mark parts to colour: "q"=question word, "pron"=pronoun/subject, "be"=am/is/are, "verb"=main verb, "neg"=not/n't, "key"=the target structure word
        { "en": "What's this?", "tr": "Bu ne?", "hl": [["What's", "q"], ["this", "key"]] },
        { "en": "It's a pen.", "tr": "Bu bir kalem.", "hl": [["It's", "pron"]] }
      ],
      "items": [                    // 8-12 ORIGINAL practice items, increasing difficulty, all answers unambiguous
        { "type": "choose", "q": "___ this? It's a book.", "options": ["What's", "It's", "Is"], "answer": "What's", "tr": "Bu ne? Bu bir kitap." },
        { "type": "choose", "q": "What's this? ___ a ruler.", "options": ["It's", "What's", "This"], "answer": "It's" },
        { "type": "order", "words": ["It's", "a", "pencil", "."], "answer": "It's a pencil.", "tr": "Bu bir kurşun kalem." },
        { "type": "tf", "q": "This is a pen.", "emoji": "📏", "answer": false }     // tf: is the sentence true for the picture (emoji)?
      ]
    }
  ],

  // PHONICS - the unit's phonics lesson (Lesson 4).
  "phonics": {
    "type": "initial",            // initial | cvc | digraph | blend | long-vowel | other  (follow the book's description)
    "title": "Initial sounds: a b c d",
    "titleTr": "Baş sesler: a b c d",
    "focus": [                    // each grapheme the lesson teaches
      { "g": "a", "name": "ay", "sound": "/æ/", "words": ["apple", "ant", "and"], "tip": "Ağzını geniş aç: æ" }  // words: 3-5 decodable example words; book's own word first; tip: short Turkish pronunciation tip
    ],
    "chant": ["This is an apple, a, a, a."],   // ORIGINAL 2-4 line chant using the focus sounds (do NOT copy the book's chant)
    "minimalPairs": [["cat","cap"]]            // optional pairs for sound discrimination, only real words a child might know
  },

  // DIALOGUE - an ORIGINAL short conversation (6-10 lines) in the unit's situation using ONLY the unit's words + structures
  // (+ earlier units). Do NOT copy the book's story text. Use these recurring original characters:
  //   Lily (girl, 7), Sam (boy, 7), Mia (girl, little sister, 4), Mr Brown (teacher). b2 (American) may use "Mr. Brown".
  "dialogue": {
    "title": "Look at my bag!",
    "lines": [
      { "who": "Sam", "en": "Look, Lily! What's this?", "tr": "Bak Lily! Bu ne?" },
      { "who": "Lily", "en": "It's a ruler.", "tr": "Bu bir cetvel." }
    ],
    "questions": [                // 3-4 comprehension items
      { "type": "mcq", "q": "What has Sam got?", "options": ["a ruler", "a book", "a bag"], "answer": "a ruler" },
      { "type": "who", "q": "Who says 'It's a ruler.'?", "options": ["Lily", "Sam"], "answer": "Lily" }
    ]
  },

  // READING - an ORIGINAL short text in the style/topic of the unit's Skills lesson (e.g. a description, a letter, a poster)
  // b1: 4-7 short sentences. b2: 6-9 sentences. b3: 8-12 sentences. Use the unit's words and structures.
  "reading": {
    "title": "My classroom",
    "kind": "description",        // description | letter | email | poster | story | diary | interview | factfile
    "text": [ { "en": "This is my classroom.", "tr": "Bu benim sınıfım." } ],
    "questions": [                // 5-6 items mixing types
      { "type": "mcq", "q": "...", "options": ["...","...","..."], "answer": "..." },
      { "type": "tf", "q": "...", "answer": true },
      { "type": "order", "items": ["first event","second event","third event"] },   // correct order; app shuffles
      { "type": "complete", "q": "My bag is ___.", "options": ["red","big","old"], "answer": "red" }
    ]
  },

  // WRITING - 2-3 guided writing tasks following the book's writing skill for the unit.
  "writing": [
    { "prompt": "Write about your pencil case.", "promptTr": "Kalem kutunu anlat.", "frame": "This is my ___. It's ___.", "model": "This is my pen. It's blue." }
  ],

  // Optional: Fluency Time / Everyday English / Culture pages that FOLLOW this unit in the book.
  "extras": [
    { "kind": "fluency", "title": "Introductions", "pages": [22], "phrases": [ { "en": "Nice to meet you.", "tr": "Tanıştığımıza memnun oldum." } ] }
  ],
  "notes": "anything unreadable / uncertain on these pages"
}
```

Rules
- Only what the book really teaches goes in `words`/`sentences`/`grammar.title/rule`/`phonics.focus`. Anything you write yourself (dialogues, readings, chants, practice items) must be ORIGINAL text, never copied sentences from the book's stories, songs or reading texts.
- English must be correct and natural; Turkish must be natural, simple, correct (use ş, ç, ğ, ı, İ, ö, ü properly).
- Every `answer` must exactly equal one of its `options` (for choose/mcq/complete/who).
- Keep the book's spelling variety (British for b1/b3, American for b2).
- No vocabulary above the child's level in examples, dialogues or readings.
