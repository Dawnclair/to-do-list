const taskInput = document.getElementById("taskInput");
const addTaskButton = document.getElementById("addTaskButton");
const taskList = document.getElementById("taskList");
const boardSelect = document.getElementById("boardSelect");
const addBoardButton = document.getElementById("addBoardButton");

const boards = {
    "Общие": []
};

let currentBoard = "Общие";

function renderTasks(){
    taskList.innerHTML = "";
    boards[currentBoard].forEach(function(task){
        taskList.appendChild(task);
    });
}

//Функция создания задач
function addTask(){
    //Получение текста
    const taskText = taskInput.value.trim();
    //Защита от пустого ввода
    if (taskText === ""){
        return;
    }

    const taskItem = document.createElement("li");
    taskItem.className = "flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-lg p-3";

    const taskName = document.createElement("span");
    taskName.textContent = taskText;
    taskName.className = "text-slate-700 flex-1";
    //Кнопка добавить
    const completeButton = document.createElement("button");
    completeButton.textContent = "\u2714";
    completeButton.className = "text-green-600 hover:bg-green-100 px-3 py-1 rounded-lg mr-2";
    //Выделение добавленной задачи
    completeButton.addEventListener("click", function (){
        taskName.classList.toggle("line-through");
        taskName.classList.toggle("text-slate-400");
    });
    //Кнопка добавить подэлемент
    const subTaskButton = document.createElement("button");
    subTaskButton.textContent = "+ Подзадача";
    subTaskButton.className = "text-blue-600 hover:bg-blue-100 px-3 py-1 rounded-lg";

    const subTaskList = document.createElement("ul");
    subTaskList.className = "w-full pl-6 space-y-2";

    subTaskButton.addEventListener("click", function(){
        const subTaskText = prompt("Введите название подзадачи:");
        if (!subTaskText || subTaskText.trim() === ""){
            return;
        }

        const subTaskItem = document.createElement("li");
        subTaskItem.className = "flex items-center gap-2 text-slate-600";

        const checkBox = document.createElement("input");
        checkBox.type = "checkbox";

        const subTaskName = document.createElement("span");
        subTaskName.textContent = subTaskText.trim();

        checkBox.addEventListener("change", function(){
            subTaskName.style.textDecoration = checkBox.checked ? "line-through" : "none";
            subTaskName.style.color = checkBox.checked ? "#94a3b8" : "#475569";
        });

        const deleteSubTaskButton = document.createElement("button");
        deleteSubTaskButton.textContent = "x";
        deleteSubTaskButton.className = "text-red-500 hover:bg-red-100 px-2 rounded";
        deleteSubTaskButton.addEventListener("click", function(){
            subTaskItem.remove();
        });

        subTaskItem.appendChild(checkBox);
        subTaskItem.appendChild(subTaskName);
        subTaskItem.appendChild(deleteSubTaskButton);
        subTaskList.appendChild(subTaskItem);
    });
    //Кнопка удалить
    const deleteButton = document.createElement("button");
    deleteButton.textContent = "Удалить";
    deleteButton.className = "text-red-500 hover:bg-red-100 px-3 py-1 rounded-lg";

    deleteButton.addEventListener("click", function (){
        boards[currentBoard] = boards[currentBoard].filter(task => task !== taskItem);
        renderTasks();
    });

    taskItem.appendChild(taskName);
    taskItem.appendChild(completeButton);
    taskItem.appendChild(subTaskButton);
    taskItem.appendChild(deleteButton);
    taskItem.appendChild(subTaskList);
    boards[currentBoard].push(taskItem);
    renderTasks();
    taskInput.value = "";   
}

addTaskButton.addEventListener("click", addTask);
taskInput.addEventListener("keydown", function (event){
    if (event.key === "Enter"){
        addTask();
    }
})
boardSelect.addEventListener("change", function(){
    const selectedBoard = boardSelect.value;
    if (!boards[selectedBoard]){
        console.error("Доска не найдена:", selectedBoard);
        return;
    }

    currentBoard = selectedBoard;
    renderTasks();
});

addBoardButton.addEventListener("click", function() {
    const boardName = prompt("Введите название новой доски:");
    if (!boardName || boardName.trim() === ""){
        return;
    }
    const name = boardName.trim();

    if (boards[name]){
        alert("Такая доска уже есть!");
        return;
    }

    boards[name] = [];
    const option = document.createElement("option");
    option.value = name;
    option.textContent = name;

    boardSelect.appendChild(option);
    boardSelect.value = name;
    currentBoard = name;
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
    try{
        const text = await navigation.clipboard.readText();
        if (text.trim()){
            document.getElementById("taskInput").value = text;
        } else {
            alert("Буфер обмена пуст!");
        }
    } catch (error) {
        alert("Не удалось прочитать буфер обмена!")
    }
});