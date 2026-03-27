// Core DOM references
const keyboardSection = document.getElementById('qwerty');
const wordSection = document.getElementById('word');
const overlay = document.getElementById('overlay');
const setupFormEl = document.getElementById('setup-form');
const gameTitleEl = document.getElementById('game-title');
const guessedLettersListEl = document.getElementById('guessed-letters-list');
const definitionTextEl = document.querySelector('#definition p');

// Game state
let missed = 0;
let currentStreak = 0;
let difficulty = '';
let lifeIcon = '';
let currentWordChars = [];

// Helpers: element lookup/state formatting
function getWordListEl() {
  return wordSection.querySelector('ul');
}

function getLifeImageEls() {
  return document.querySelectorAll('img[alt="Life remaining"]');
}

function getLifeImagePath(state) {
  return `images/${state}${lifeIcon}.png`;
}

// Helpers: reset shared UI pieces between rounds
function resetKeyboardButtons() {
  const keyboardButtons = keyboardSection.querySelectorAll('button');
  keyboardButtons.forEach(button => {
    button.disabled = false;
    button.classList.remove('chosen');
  });
}

function clearGuessedLetters() {
  guessedLettersListEl.innerHTML = '';
}

function resetLifeImages() {
  const liveImagePath = getLifeImagePath('live');
  getLifeImageEls().forEach(image => {
    image.src = liveImagePath;
  });
}

function clearWordDisplay() {
  getWordListEl().innerHTML = '';
}

function setDefinitionText(text) {
  definitionTextEl.textContent = text;
}

// Overlay states: start/win/lose/none
function setOverlayState(state) {
  overlay.classList.remove('start', 'win', 'lose');
  if (state) {
    overlay.classList.add(state);
  }
}

function toggleSetupScreen(showSetup) {
  setupFormEl.hidden = !showSetup;
  gameTitleEl.hidden = !showSetup;
}

// Reset transient state for a new round
function resetRoundState() {
  missed = 0;
  resetKeyboardButtons();
  clearGuessedLetters();
  resetLifeImages();
}

// Pull a random word from answers.json for the selected difficulty
async function getRandomWordChars() {
  try {
    const response = await fetch('./answers.json');
    const data = await response.json();
    const wordList = data.answers[difficulty];
    const randomIndex = Math.floor(Math.random() * wordList.length);
    return wordList[randomIndex].split('');
  } catch (error) {
    console.error('Error loading answers:', error);
    return [];
  }
}

// Start game from setup form selections
setupFormEl.addEventListener('submit', async (event) => {
  event.preventDefault();

  difficulty = document.getElementById('difficulty').value;
  lifeIcon = document.getElementById('lifeicon').value;

  resetRoundState();
  setOverlayState('');
  toggleSetupScreen(false);

  currentWordChars = await getRandomWordChars();
  currentStreak = parseInt(localStorage.getItem(`currentStreak_${difficulty}`)) || 0;

  addWordToDisplay(currentWordChars);
  fetchAndShowDefinition(currentWordChars.join(''));
});

// Render each character as a hidden puzzle tile
function addWordToDisplay(chars) {
  const wordListEl = getWordListEl();
  wordListEl.innerHTML = '';

  chars.forEach(char => {
    const letterEl = document.createElement('li');
    letterEl.classList.add('letter');
    letterEl.textContent = char;
    wordListEl.appendChild(letterEl);
  });
}

// Reveal every occurrence of the guessed letter
function revealMatchingLetter(letter) {
  const letterEls = document.querySelectorAll('li.letter');
  let found = false;

  letterEls.forEach(letterEl => {
    if (letterEl.textContent.toLowerCase() === letter.toLowerCase()) {
      letterEl.classList.add('show');
      found = true;
    }
  });

  return found ? letter : null;
}

// Add guessed letters to the side history list
function addGuessedLetter(letter) {
  const guessedLetterEl = document.createElement('li');
  guessedLetterEl.textContent = letter.toUpperCase();
  guessedLetterEl.classList.add('guessed-letter');
  guessedLettersListEl.appendChild(guessedLetterEl);
}

// Swap one live icon to a lost icon
function removeLife() {
  missed++;
  const lifeImageEls = getLifeImageEls();
  const imageToReplace = lifeImageEls[missed - 1];

  if (imageToReplace) {
    imageToReplace.src = getLifeImagePath('lost');
  }
}

// Handle one on-screen/keyboard guess action
function handleInteraction(button) {
  button.disabled = true;
  button.classList.add('chosen');

  const guessedLetter = button.textContent;
  addGuessedLetter(guessedLetter);

  const result = revealMatchingLetter(guessedLetter);
  if (result === null) {
    removeLife();
  }

  checkWinCondition();
}

// Determine whether the player won or lost after each guess
function checkWinCondition() {
  if (overlay.classList.contains('start')) {
    return;
  }

  const revealedCount = document.querySelectorAll('li.letter.show').length;
  const totalCount = document.querySelectorAll('li.letter').length;

  if (totalCount > 0 && revealedCount === totalCount) {
    currentStreak++;
    localStorage.setItem(`currentStreak_${difficulty}`, currentStreak);

    const bestStreakKey = `bestStreak_${difficulty}`;
    const bestStreak = parseInt(localStorage.getItem(bestStreakKey)) || 0;
    if (currentStreak > bestStreak) {
      localStorage.setItem(bestStreakKey, currentStreak);
    }

    updateStreakDisplay();
    setOverlayState('win');
  } else if (missed >= 5) {
    currentStreak = 0;
    localStorage.setItem(`currentStreak_${difficulty}`, currentStreak);
    updateStreakDisplay();
    setOverlayState('lose');
  }
}

// Fetch a definition hint; fallback to default prompt on no result/error
async function fetchAndShowDefinition(word) {
  try {
    const response = await fetch(`https://api.datamuse.com/words?sp=${word}&md=d&max=1`);
    const data = await response.json();

    if (data && data.length > 0 && data[0].defs) {
      setDefinitionText(data[0].defs[0]);
    } else {
      setDefinitionText('Guess the word!');
    }
  } catch (error) {
    console.error('Error fetching definition:', error);
    setDefinitionText('Guess the word!');
  }
}

// Keep win/lose overlay stats in sync with localStorage
function updateStreakDisplay() {
  const bestStreakKey = `bestStreak_${difficulty}`;
  const bestStreak = parseInt(localStorage.getItem(bestStreakKey)) || 0;

  const winScreen = document.querySelector('.win-screen');
  const loseScreen = document.querySelector('.lose-screen');

  if (winScreen) {
    const winParagraphs = winScreen.querySelectorAll('p');
    winParagraphs.forEach(paragraph => {
      if (paragraph.textContent.includes('Current Streak')) {
        paragraph.textContent = `Current Streak: ${currentStreak}`;
      } else if (paragraph.textContent.includes('Best Streak')) {
        paragraph.textContent = `Best Streak: ${bestStreak}`;
      }
    });
  }

  if (loseScreen) {
    const loseParagraphs = loseScreen.querySelectorAll('p');
    loseParagraphs.forEach(paragraph => {
      if (paragraph.textContent.includes('Best Streak')) {
        paragraph.textContent = `Best Streak: ${bestStreak}`;
      }
    });
  }
}

// Start a new game immediately after win/lose
async function playAgain() {
  resetRoundState();
  setOverlayState('');

  currentWordChars = await getRandomWordChars();
  addWordToDisplay(currentWordChars);
  fetchAndShowDefinition(currentWordChars.join(''));
}

// Return to setup screen and clear active round UI
function goHome() {
  currentStreak = 0;
  resetRoundState();
  setOverlayState('start');
  toggleSetupScreen(true);
  clearWordDisplay();
  setDefinitionText('');
}

// End-screen actions: play again/home
overlay.addEventListener('click', (event) => {
  const isEndScreen = overlay.classList.contains('win') || overlay.classList.contains('lose');
  if (!isEndScreen) {
    return;
  }

  if (event.target.classList.contains('btn_reset')) {
    playAgain();
  }

  if (event.target.classList.contains('btn_home')) {
    goHome();
  }
});

// On-screen keyboard click handling
keyboardSection.addEventListener('click', (event) => {
  if (event.target.tagName === 'BUTTON') {
    handleInteraction(event.target);
  }
});

// Physical keyboard support (A-Z)
document.addEventListener('keydown', (event) => {
  const pressedKey = event.key.toLowerCase();
  if (!/^[a-z]$/.test(pressedKey)) {
    return;
  }

  const keyboardButtons = keyboardSection.querySelectorAll('button');
  keyboardButtons.forEach(button => {
    const matchesKey = button.textContent.toLowerCase() === pressedKey;
    if (matchesKey && !button.disabled) {
      handleInteraction(button);
    }
  });
});
