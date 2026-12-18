import sqlite3, json, webbrowser
from http.server import HTTPServer, SimpleHTTPRequestHandler

# 1. Инициализация БД SQLite (таблицы данных + связные таблицы ВНК)
db = sqlite3.connect("todo.db", check_same_thread=False)
db.row_factory = sqlite3.Row
db.executescript("""
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, nick TEXT UNIQUE, password TEXT);
    CREATE TABLE IF NOT EXISTS containers (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT);
    CREATE TABLE IF NOT EXISTS tasks (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT, done INTEGER DEFAULT 0);
    CREATE TABLE IF NOT EXISTS subtasks (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT, done INTEGER DEFAULT 0);

    CREATE TABLE IF NOT EXISTS user_containers (user_id INTEGER REFERENCES users(id), container_id INTEGER REFERENCES containers(id));
    CREATE TABLE IF NOT EXISTS container_tasks (container_id INTEGER REFERENCES containers(id), task_id INTEGER REFERENCES tasks(id));
    CREATE TABLE IF NOT EXISTS task_subtasks (task_id INTEGER REFERENCES tasks(id), subtask_id INTEGER REFERENCES subtasks(id));
""")

class Handler(SimpleHTTPRequestHandler):
    def send_json(self, data, code=200):
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.wfile.write(json.dumps(data).encode())

    def do_OPTIONS(self):
        self.send_response(200)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    def do_GET(self):
        if self.path.startswith("/data/"):
            uid = int(self.path.split("/")[-1])
            boards = [dict(r) for r in db.execute("SELECT c.* FROM containers c JOIN user_containers uc ON c.id=uc.container_id WHERE uc.user_id=?", (uid,))]
            tasks = [dict(r) for r in db.execute("SELECT t.*, ct.container_id FROM tasks t JOIN container_tasks ct ON t.id=ct.task_id JOIN user_containers uc ON ct.container_id=uc.container_id WHERE uc.user_id=?", (uid,))]
            subs = [dict(r) for r in db.execute("SELECT s.*, ts.task_id FROM subtasks s JOIN task_subtasks ts ON s.id=ts.subtask_id JOIN container_tasks ct ON ts.task_id=ct.task_id JOIN user_containers uc ON ct.container_id=uc.container_id WHERE uc.user_id=?", (uid,))]
            return self.send_json({"boards": boards, "tasks": tasks, "subs": subs})
        super().do_GET()

    def do_POST(self):
        d = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        with db:
            if self.path == "/auth":
                if d["mode"] == "reg":
                    try:
                        uid = db.execute("INSERT INTO users (nick, password) VALUES (?, ?)", (d["nick"], d["password"])).lastrowid
                        cid = db.execute("INSERT INTO containers (title) VALUES ('Общие')").lastrowid
                        db.execute("INSERT INTO user_containers VALUES (?, ?)", (uid, cid))
                        return self.send_json({"id": uid})
                    except:
                        return self.send_json({"err": "Ник занят"}, 400)
                u = db.execute("SELECT id FROM users WHERE nick=? AND password=?", (d["nick"], d["password"])).fetchone()
                return self.send_json({"id": u["id"]}) if u else self.send_json({"err": "Неверный логин/пароль"}, 400)

            if self.path == "/add":
                tbl, link = {"board": ("containers", "user_containers"), "task": ("tasks", "container_tasks"), "sub": ("subtasks", "task_subtasks")}[d["type"]]
                new_id = db.execute(f"INSERT INTO {tbl} (title) VALUES (?)", (d["title"],)).lastrowid
                db.execute(f"INSERT INTO {link} VALUES (?, ?)", (d["parentId"], new_id))
                return self.send_json({"id": new_id})

            if self.path == "/act":
                tbl = "tasks" if d["type"] == "task" else "subtasks"
                if d["act"] == "toggle":
                    db.execute(f"UPDATE {tbl} SET done = 1 - done WHERE id=?", (d["id"],))
                if d["act"] == "del":
                    # ДОБАВЛЕНО: сначала удаляем связь из связной таблицы (ВНК), затем саму запись
                    if d["type"] == "task":
                        db.execute("DELETE FROM task_subtasks WHERE task_id=?", (d["id"],))
                        db.execute("DELETE FROM container_tasks WHERE task_id=?", (d["id"],))
                    else:
                        db.execute("DELETE FROM task_subtasks WHERE subtask_id=?", (d["id"],))
                    db.execute(f"DELETE FROM {tbl} WHERE id=?", (d["id"],))
                return self.send_json({"ok": 1})

print("Сервер запущен: http://localhost:8000")
webbrowser.open("http://localhost:8000")
HTTPServer(("", 8000), Handler).serve_forever()