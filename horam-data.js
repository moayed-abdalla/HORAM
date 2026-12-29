const HORAM_DATA = {
  "weekStart": "2026-12-22T19:52:47+03:00",
  "weekEnd": "2026-12-29T19:52:47+03:00",
  "users": [
    {
      "name": "Hilal",
      "code": "1111",
      "photo": "images/avatars/hilal.jpeg"
    },
    {
      "name": "Omar",
      "code": "2222",
      "photo": "images/avatars/omar.jpeg"
    },
    {
      "name": "Rami",
      "code": "3333",
      "photo": "images/avatars/rami.jpeg"
    },
    {
      "name": "Ahmed",
      "code": "4444",
      "photo": "images/avatars/ahmed.jpeg"
    },
    {
      "name": "Moayed",
      "code": "5555",
      "photo": "images/avatars/moayed.jpeg"
    }
  ],
  "challenges": [
    {
      "id": "run",
      "name": "100km run",
      "unit": "km run",
      "prompt": "How many kilometers did you run?",
      "total": 100
    },
    {
      "id": "books",
      "name": "5 books",
      "unit": "books",
      "prompt": "How many books did you finish?",
      "total": 5
    },
    {
      "id": "pushups",
      "name": "1000 push ups",
      "unit": "push ups",
      "prompt": "How many push-ups did you do?",
      "total": 1000
    },
    {
      "id": "plank",
      "name": "1 hour plank",
      "unit": "minutes plank",
      "prompt": "How many minutes did you plank?",
      "total": 60
    }
  ],
  "remaining": {
    "run": 97.6,
    "books": 4,
    "pushups": 495,
    "plank": 54
  },
  "contributions": {
    "Hilal": {
      "run": 0,
      "books": 0,
      "pushups": 50,
      "plank": 0
    },
    "Omar": {
      "run": 0,
      "books": 1,
      "pushups": 240,
      "plank": 2
    },
    "Rami": {
      "run": 2.4,
      "books": 0,
      "pushups": 100,
      "plank": 1
    },
    "Ahmed": {
      "run": 0,
      "books": 0,
      "pushups": 10,
      "plank": 0
    },
    "Moayed": {
      "run": 0,
      "books": 0,
      "pushups": 105,
      "plank": 3
    }
  },
  "migrationOpen": false,
  "devices": {},
  "imports": [],
  "version": 25
};

if (typeof window !== "undefined") window.HORAM_DATA = HORAM_DATA;
if (typeof module !== "undefined") module.exports = HORAM_DATA;
