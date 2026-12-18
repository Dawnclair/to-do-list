const taskInput = document.getElementById("taskInput");
const addTaskButton = document.getElementById("addTaskButton");
const taskList = document.getElementById("taskList");
const boardSelect = document.getElementById("boardSelect");
const addBoardButton = document.getElementById("addBoardButton");

let userId = null;
let currentBoard = null;

function renderTasks(){
    taskList.innerHTML = "";
    boards[currentBoard].forEach(function(task){
        taskList.appendChild(task);
    });
}
//Запрос к todo.py
const API_URL = "http://127.0.0.1:8000";
const api = (url, body) => fetch(API_URL + url, { method: "POST", body: JSON.stringify(body) }).then(r => r.json());

//Регистрации/вход
async function auth(mode) {
    const res = await api("/auth", { mode, nick: nickIn.value, password: passIn.value });
    if (res.err) return alert(res.err);
    userId = res.id;
    document.getElementById("authBox").remove();
    renderTasks();
}

//Работа с списком задач
async function renderTasks() {
    const data = await fetch(`${API_URL}/data/${userId}`).then(r => r.json());

    //Список досок из БД
    boardSelect.innerHTML = "";
    data.boards.forEach(b => boardSelect.add(new Option(b.title, b.id)));
    if (!currentBoard && data.boards.length) currentBoard = data.boards[0].id;
    boardSelect.value = currentBoard;

    taskList.innerHTML = "";
    
    //Список задач
    data.tasks.filter(t => t.container_id == currentBoard).forEach(function(t) {
        const taskItem = document.createElement("li");
        taskItem.className = "flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-lg p-3";

        const taskName = document.createElement("span");
        taskName.textContent = t.title;
        //Если в БД t.done == 1 зачеркнуть
        taskName.className = `text-slate-700 flex-1 ${t.done ? "line-through text-slate-400" : ""}`;

        //Кнопка выполнить задачу
        const completeButton = document.createElement("button");
        completeButton.textContent = "\u2714";
        completeButton.className = "text-green-600 hover:bg-green-100 px-3 py-1 rounded-lg mr-2";
        //Запрос на перерисовывание в БД
        completeButton.addEventListener("click", async function() {
            await api("/act", { type: "task", act: "toggle", id: t.id });
            renderTasks();
        });

        //Кнопка добавить подэлемент
        const subTaskButton = document.createElement("button");
        subTaskButton.textContent = "+ Подзадача";
        subTaskButton.className = "text-blue-600 hover:bg-blue-100 px-3 py-1 rounded-lg";

        const subTaskList = document.createElement("ul");
        subTaskList.className = "w-full pl-6 space-y-2";

        //Отправка в БД
        subTaskButton.addEventListener("click", async function() {
            const subTaskText = prompt("Введите название подзадачи:");
            if (!subTaskText || subTaskText.trim() === "") {
                return;
            }
            await api("/add", { type: "sub", parentId: t.id, title: subTaskText.trim() });
            renderTasks();
        });

        //Список подзадач
        data.subs.filter(s => s.task_id == t.id).forEach(function(s) {
            const subTaskItem = document.createElement("li");
            subTaskItem.className = "flex items-center gap-2 text-slate-600";

            const checkBox = document.createElement("input");
            checkBox.type = "checkbox";
            checkBox.checked = !!s.done;

            const subTaskName = document.createElement("span");
            subTaskName.textContent = s.title;
            subTaskName.style.textDecoration = s.done ? "line-through" : "none";
            subTaskName.style.color = s.done ? "#94a3b8" : "#475569";

            //Статус выполнен в БД
            checkBox.addEventListener("change", async function() {
                await api("/act", { type: "sub", act: "toggle", id: s.id });
                renderTasks();
            });

            const deleteSubTaskButton = document.createElement("button");
            deleteSubTaskButton.textContent = "x";
            deleteSubTaskButton.className = "text-red-500 hover:bg-red-100 px-2 rounded";
            //Удаление подзадачи
            deleteSubTaskButton.addEventListener("click", async function() {
                await api("/act", { type: "sub", act: "del", id: s.id });
                renderTasks();
            });

            subTaskItem.appendChild(checkBox);
            subTaskItem.appendChild(subTaskName);
            subTaskItem.appendChild(deleteSubTaskButton);
            subTaskList.appendChild(subTaskItem);
        });

        //Удаление задачи
        const deleteButton = document.createElement("button");
        deleteButton.textContent = "Удалить";
        deleteButton.className = "text-red-500 hover:bg-red-100 px-3 py-1 rounded-lg";
        deleteButton.addEventListener("click", async function() {
            await api("/act", { type: "task", act: "del", id: t.id });
            renderTasks();
        });

        taskItem.appendChild(taskName);
        taskItem.appendChild(completeButton);
        taskItem.appendChild(subTaskButton);
        taskItem.appendChild(deleteButton);
        taskItem.appendChild(subTaskList);
        taskList.appendChild(taskItem);
    });
}

//Отправление запроса на создание задачи
async function addTask() {
    const taskText = taskInput.value.trim();
    if (taskText === "") {
        return;
    }
    await api("/add", { type: "task", parentId: currentBoard, title: taskText });
    taskInput.value = "";
    renderTasks();
}

addTaskButton.addEventListener("click", addTask);
taskInput.addEventListener("keydown", function(event) {
    if (event.key === "Enter") {
        addTask();
    }
});

//Переключение досок
boardSelect.addEventListener("change", function() {
    currentBoard = boardSelect.value;
    renderTasks();
});

//Отправление запроса на создание доски
addBoardButton.addEventListener("click", async function() {
    const boardName = prompt("Введите название новой доски:");
    if (!boardName || boardName.trim() === "") {
        return;
    }
    const name = boardName.trim();

    const res = await api("/add", { type: "board", parentId: userId, title: name });
    currentBoard = res.id;
    renderTasks();
});

//Голосовой ввод :(
const voiceButton = document.getElementById("voiceButton");
const voiceStatus = document.getElementById("voiceStatus");
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

if (SpeechRecognition) {
    const recognition = new SpeechRecognition();
    let isListening = false;

    recognition.lang = "ru-RU";
    recognition.continuous = false;
    recognition.interimResults = true;

    voiceButton.addEventListener("click", () => {
        if (isListening) {
            recognition.stop();
            return;
        }
        try {
            recognition.start();
        } catch (err) {
            console.error(err);
        }
    });

    recognition.onstart = () => {
        isListening = true;
        voiceStatus.textContent = "Говорите...";
        voiceButton.classList.add("bg-red-600");
    };

    recognition.onresult = (event) => {
        const text = event.results[0][0].transcript;
        document.getElementById("taskInput").value = text;
        
        // Если фраза закончена (isFinal)
        if (event.results[0].isFinal) {
            voiceStatus.textContent = "Речь распознана!";
        }
    };

    recognition.onerror = (event) => {
        isListening = false;
        voiceButton.classList.remove("bg-red-600");
        
        if (event.error === "no-speech") {
            voiceStatus.textContent = "Вы ничего не сказали!";
        } else if (event.error === "not-allowed") {
            voiceStatus.textContent = "Доступ к микрофону запрещён.";
        } else {
            voiceStatus.textContent = "Ошибка: " + event.error;
        }
    };

    recognition.onend = () => {
        isListening = false;
        voiceButton.classList.remove("bg-red-600");
        if (voiceStatus.textContent === "Говорите...") {
            voiceStatus.textContent = "Голосовой ввод завершён";
        }
    };
} else {
    voiceButton.disabled = true;
    voiceStatus.textContent = "Голосовой ввод не поддерживается этим браузером!";
}

//Из буфера
const pasteButton = document.getElementById("pasteButton");
pasteButton.addEventListener("click", async () => {
    try {
        // ИЗМЕНЕНО: исправлена опечатка navigation -> navigator, чтобы кнопка работала
        const text = await navigator.clipboard.readText();
        if (text.trim()) {
            document.getElementById("taskInput").value = text;
        } else {
            alert("Буфер обмена пуст!");
        }
    } catch (error) {
        alert("Не удалось прочитать буфер обмена!");
    }
});