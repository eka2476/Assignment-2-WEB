# Assignment 2 — Contacts API with Express

- Full name: Khamza Yerkezhan
- Group: SE-2534
- Last digit of student ID: 8
- Variant: 8 (Contacts)

This is the Contacts API from Assignment 1, rebuilt using Express 5 and an MVC-style structure. It stores contacts in `data/contacts.json`, using the five sample contacts from Assignment 1.

## Installation

Requirements: Node.js 22 or newer and npm.

```bash
npm install
npm start
```

Development mode:

```bash
npm run dev
```

The default server address is http://localhost:3000. The `PORT` environment variable can change it.

## Endpoints

| Method | Path | Action | Success |
|---|---|---|---|
| GET | / | API and student information | 200 |
| GET | /api/contacts | List all contacts | 200 |
| GET | /api/contacts?group=family | Filter by group (case-insensitive exact match) | 200 |
| GET | /api/contacts/:id | Get a contact by ID | 200 |
| POST | /api/contacts | Create a contact | 201 + Location |
| PUT | /api/contacts/:id | Replace all editable contact fields | 200 |
| PATCH | /api/contacts/:id | Update only supplied editable fields | 200 |
| DELETE | /api/contacts/:id | Delete a contact | 204 |
| Unsupported | Known path | Method not allowed | 405 + Allow |
| Any | Unknown path | Route not found | 404 |

### Contact fields

- `name`: required non-empty string.
- `email`: required string containing @.
- `phone`: optional string.
- `group`: optional; family, friends or work.
- `id`, `createdAt` and `updatedAt` are set by the server; client values and unknown fields are ignored.

POST and PUT check all required fields. PATCH validates only supplied fields. PUT removes optional fields that are not supplied. Invalid input returns 400 with all validation problems. Validation runs before the controller, even if the ID does not exist.

### Example POST body

```json
{
  "name": "Alex",
  "email": "alex@example.com",
  "phone": "+77010000123",
  "group": "friends"
}
```

The API uses `{"data": {...}}` for a single record and `{"count": 2, "data": [...]}` for a list. Errors use an `error` object with status and message. Validation errors include details, and unexpected server errors include the request ID. Every response has the X-Request-Id header.

## Architecture

A request first passes through the request ID middleware and logger, then `express.json()` parses its body. The router matches the method and path and runs validation when required. The controller reads `req.params`, `req.query` or `req.body`, calls the contacts model, and returns a JSON response with the correct status code. The model validates fields, reads and writes the JSON data with `fs/promises`, and does not use req or res. Unknown paths go to the not-found middleware and errors from asynchronous code reach the final centralized error handler.

## What Express replaced from Assignment 1

| Assignment 1 (pure Node.js) | Assignment 2 (Express 5) |
|---|---|
| `http.createServer()` and a custom request callback | `express()` and `app.listen()` |
| Manual method and path matching in router.js | `express.Router()` and `router.route()` |
| `new URL(req.url)` and regular expressions for IDs | `req.query` and `req.params` |
| Reading request-body chunks and calling `JSON.parse()` | `express.json()` and `req.body` |
| Custom `sendJson()` using writeHead, stringify and end | `res.status().json()` and `res.set()` |
| Top-level try/catch around the router | Centralized four-argument error middleware; rejected async handlers are forwarded by Express 5 |

The request logger, validation rules, ID middleware and file persistence are still custom code; only Express is used as a runtime package.

## Postman collection

1. Start the server with `npm start`.
2. In Postman, select Import and open `postman/assignment2.postman_collection.json`.
3. Run the collection in order. POST stores a new contact ID so PUT, PATCH and DELETE can use it without changing the five original sample records.
4. The collection contains each endpoint, filter request, and five required error cases. Tests check status codes, request IDs and relevant response content.

## Automated tests

```bash
npm test
```

The Node.js built-in test runner verifies the API with an isolated temporary data file; it does not modify `data/contacts.json`. No testing library needs to be installed.

## AI usage statement

ChatGPT was used to help adapt the Assignment 1 code to Express 5 and MVC, prepare the Postman collection, documentation and automated tests, and verify the implementation.
