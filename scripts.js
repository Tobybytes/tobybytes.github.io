// Change this for each new puzzle, so old progress is forgotten
const SAVE_NAME = 'christmas2026';
const FINAL_MESSAGE = 'Happy Christmas you clever ol kids, you did it! And a Merry New Year';

// Read the zones and questions out of the HTML
const zones = [];
document.querySelectorAll('.zone').forEach(function (box) {
    const questions = [];
    let clue = '';
    box.querySelectorAll('p').forEach(function (p) {
        clue += '<p>' + p.innerHTML + '</p>';
        if (p.dataset.answer) {
            questions.push({ clue: clue, answer: p.dataset.answer });
            clue = '';   // start collecting the next question
        }
    });
    zones.push({ box: box, name: box.dataset.name, hint: box.dataset.clue || 'Locked zone', questions: questions });
});

// Progress for each zone: is it open, which question, wrong guesses, etc.
let progress = JSON.parse(localStorage.getItem(SAVE_NAME));
if (!progress) {
    progress = zones.map(function () {
        return { open: false, question: 0, wrong: 0, waitUntil: 0, locked: [] };
    });
}

function save() {
    localStorage.setItem(SAVE_NAME, JSON.stringify(progress));
}

// Draw one zone on the page
function showZone(number) {
    const zone = zones[number];
    const state = progress[number];
    const question = zone.questions[state.question];

    zone.box.className = state.open ? 'zone' : 'zone greyed';

    if (state.open && !question) {
        zone.box.innerHTML = '<h2>' + zone.name + '</h2><p>Zone complete.</p>';
        return;
    }

    // A locked zone asks for its name. An open zone asks a question.
    const title = state.open ? zone.name : zone.hint;
    const clue = state.open ? question.clue : 'Find the name of this zone.';
    const answer = state.open ? question.answer : zone.name;
    const useDigits = state.open && /^\d+$/.test(answer);   // numbers only?

    let inputs = '';
    if (useDigits) {
        for (let i = 0; i < answer.length; i++) {
            if (state.locked[i]) {
                inputs += '<input class="digit locked" maxlength="1" value="' + answer[i] + '" readonly>';
            } else {
                inputs += '<input class="digit" maxlength="1" inputmode="numeric">';
            }
        }
    } else {
        inputs = '<input autocomplete="off" autocapitalize="none">';
    }

    zone.box.innerHTML =
        '<h2>' + title + '</h2>' +
        '<div>' + clue + '</div>' +
        '<form>' + inputs + '<br><button>Try it</button></form>' +
        '<p class="message"></p>';

    // Jump to the next box after typing a digit
    zone.box.querySelectorAll('.digit').forEach(function (input) {
        input.oninput = function () {
            let next = input.nextElementSibling;
            while (next && next.readOnly) next = next.nextElementSibling;
            if (input.value && next && next.tagName === 'INPUT') next.focus();
        };
    });

    zone.box.querySelector('form').onsubmit = function (event) {
        event.preventDefault();   // stop the page reloading
        checkAnswer(number, answer, useDigits);
    };
}

// Check what was typed
function checkAnswer(number, answer, useDigits) {
    const zone = zones[number];
    const state = progress[number];
    const inputs = zone.box.querySelectorAll('input');
    const message = zone.box.querySelector('.message');

    // Still waiting after too many wrong guesses?
    const secondsLeft = Math.ceil((state.waitUntil - Date.now()) / 1000);
    if (secondsLeft > 0) {
        message.textContent = 'Jammed! Wait ' + secondsLeft + ' seconds.';
        return;
    }

    let correct = false;
    let newLocks = [];

    if (useDigits) {
        let openBoxes = 0;
        inputs.forEach(function (input, i) {
            if (!state.locked[i]) {
                openBoxes++;
                if (input.value === answer[i]) newLocks.push(i);
            }
        });
        correct = newLocks.length === openBoxes;
        // Anti-forcing: only lock if at least half of the open boxes are right
        if (newLocks.length < openBoxes / 2) newLocks = [];
    } else {
        correct = inputs[0].value.trim().toLowerCase() === answer.toLowerCase();
    }

    if (correct) {
        if (state.open) state.question++;
        state.open = true;
        state.wrong = 0;
        state.waitUntil = 0;
        state.locked = [];
        save();
        showZone(number);
        checkFinished();
        return;
    }

    // Wrong: lock any boxes earned, then make them wait (5s, 10s, 20s...)
    newLocks.forEach(function (i) { state.locked[i] = true; });
    state.wrong++;
    if (state.wrong > 2) {
        const wait = Math.min(5 * 2 ** (state.wrong - 3), 300);
        state.waitUntil = Date.now() + wait * 1000;
    }
    save();
    showZone(number);
    zone.box.querySelector('.message').textContent = 'Ha ha! Wrong! My secret is safe.';
}

// If every zone is done, play the Matrix animation then show the message
function checkFinished() {
    const finished = progress.every(function (state, i) {
        return state.open && state.question >= zones[i].questions.length;
    });
    if (!finished) return;

    const canvas = document.createElement('canvas');
    canvas.id = 'c';
    document.body.appendChild(canvas);
    matrix();   // from matrix.js

    setTimeout(function () {
        canvas.remove();
        document.querySelector('h1').textContent = FINAL_MESSAGE;
        window.scrollTo(0, 0);
    }, 5000);
}

zones.forEach(function (zone, number) { showZone(number); });
checkFinished();
