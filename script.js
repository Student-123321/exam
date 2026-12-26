class BookRecord {
  //Этот класс (BookRecord) нужен как «чертёж» или шаблон, чтобы привести
  constructor(id, title, author, year, coverId) {
    //все найденные книги к одному чистому и аккуратному формату.
    this.id = id;
    this.title = title;
    this.author = author || "Muallif ko‘rsatilmagan";
    this.year = year || "Yili noma’lum";
    this.coverId = coverId || null;
  }
}

const searchForm = document.getElementById("search-form");
const searchInput = document.getElementById("search-input");
const statusMessage = document.getElementById("status-message");
const historySection = document.getElementById("history-section");
const historyListEl = document.getElementById("history-list");
const searchResultsEl = document.getElementById("search-results");
const savedBooksEl = document.getElementById("saved-books");
const resultsCountEl = document.getElementById("results-count");
const savedCountEl = document.getElementById("saved-count");

let savedBooks = JSON.parse(localStorage.getItem("savedBooks")) || [];
let searchHistory = JSON.parse(localStorage.getItem("searchHistory")) || [];
let currentResults = [];

//Эта функция выводит на экран цветное уведомление для пользователя
function showStatus(text, type = "info") {
  statusMessage.textContent = text;
  statusMessage.className = `status ${type}`;
}
//сохраняет список прочитанных книг и историю поиска в постоянную память браузера
function syncStorage() {
  localStorage.setItem("savedBooks", JSON.stringify(savedBooks));
  localStorage.setItem("searchHistory", JSON.stringify(searchHistory));
}
//отрисовывает на экране список последних поисковых запросов в виде кликабельных тегов с кнопкой удаления ×
function renderHistory() {
  historyListEl.innerHTML = "";
  if (searchHistory.length === 0) {
    historySection.style.display = "none";
    return;
  }

  historySection.style.display = "block";
  searchHistory.forEach((query, index) => {
    historyListEl.innerHTML += `
      <div class="history-item">
        <span onclick="repeatSearch(${index})">${query}</span>
        <button onclick="deleteHistoryItem(${index})" title="O‘chirish">×</button>
      </div>
    `;
  });
}
//формирует обложку для карточки
function getCoverHTML(coverId, title) {
  if (coverId) {
    const coverHost = "https://" + "covers.openlibrary.org";
    const coverUrl = coverHost + "/b/id/" + coverId + "-M.jpg";
    return `<img class="book-cover" src="${coverUrl}" alt="${title}" loading="lazy">`;
  }
  return `<div class="book-cover-placeholder">📘</div>`;
}
//отвечает за отрисовку левой колонки «Результаты поиска» — она превращает массив найденных
//книг currentResults в готовые карточки на экране.
function renderSearchResults() {
  searchResultsEl.innerHTML = "";
  resultsCountEl.textContent = currentResults.length;

  if (currentResults.length === 0) {
    searchResultsEl.innerHTML = `
      <div class="empty-state">
        <span>🔎</span>
        Qidiruv natijalari shu yerda ko‘rinadi
      </div>
    `;
    return;
  }

  currentResults.forEach((book, index) => {
    searchResultsEl.innerHTML += `
      <div class="book-card">
        ${getCoverHTML(book.coverId, book.title)}
        <div class="book-info">
          <h4>${book.title}</h4>
          <div class="book-meta">
            <span>✍️ ${book.author}</span>
            <span class="year-tag">📅 ${book.year}</span>
          </div>
        </div>
        <div class="card-actions">
          <button class="btn-save" onclick="addToSaved(${index})">+ Ro‘yxatga</button>
          <button class="btn-delete" onclick="deleteResult(${index})">O‘chirish</button>
        </div>
      </div>
    `;
  });
}
//отрисовывает правую колонку «Прочитанное / Проверенное»
//она берёт сохранённые пользователем книги из массива savedBooks и выводит их карточками на экран.
function renderSavedBooks() {
  savedBooksEl.innerHTML = "";
  savedCountEl.textContent = savedBooks.length;

  if (savedBooks.length === 0) {
    savedBooksEl.innerHTML = `
      <div class="empty-state">
        <span>📚</span>
        Saqlangan kitoblar ro‘yxati hozircha bo‘sh
      </div>
    `;
    return;
  }

  savedBooks.forEach((book, index) => {
    savedBooksEl.innerHTML += `
      <div class="book-card">
        ${getCoverHTML(book.coverId, book.title)}
        <div class="book-info">
          <h4>${book.title}</h4>
          <div class="book-meta">
            <span>✍️ ${book.author}</span>
            <span class="year-tag">📅 ${book.year}</span>
          </div>
        </div>
        <div class="card-actions">
          <button class="btn-delete" onclick="deleteSavedBook(${index})">O‘chirish</button>
        </div>
      </div>
    `;
  });
}

async function fetchBooks(query) {
  showStatus("⏳ Ma’lumot yuklanmoqda...", "info");
  searchResultsEl.innerHTML = "";

  try {
    const apiHost = "https://" + "openlibrary.org";
    const apiPath = "/search.json?q=";
    const apiParams =
      "&fields=key,title,author_name,first_publish_year,cover_i&limit=10";
    const url = apiHost + apiPath + encodeURIComponent(query) + apiParams;

    const res = await fetch(url);

    if (!res.ok) {
      throw new Error(`Server xatosi: ${res.status}`);
    }

    const data = await res.json();

    if (!data.docs || data.docs.length === 0) {
      currentResults = [];
      renderSearchResults();
      showStatus("So‘rovingiz bo‘yicha kitob topilmadi.", "error");
      return;
    }

    currentResults = data.docs.map((item) => {
      const authorName = item.author_name
        ? item.author_name.join(", ")
        : "Noma’lum";
      return new BookRecord(
        item.key,
        item.title,
        authorName,
        item.first_publish_year,
        item.cover_i,
      );
    });

    showStatus(`Topilgan kitoblar: ${currentResults.length}`, "info");
    renderSearchResults();
  } catch (error) {
    currentResults = [];
    renderSearchResults();
    showStatus("Ma’lumot olinmadi. Internetni tekshiring.", "error");
  }
}

searchForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const query = searchInput.value.trim(); //trim - удаляет лишние пробелы

  if (!query) {
    showStatus("⚠️ Iltimos, kitob nomi yoki muallifni kiriting!", "warning");
    return;
  }

  if (!searchHistory.includes(query)) {
    //это метод массива, который проверяет, есть ли внутри него искомый элемент, и возвращает true или false
    searchHistory.unshift(query);
    syncStorage();
    renderHistory();
  }

  fetchBooks(query);
});

window.addToSaved = function (index) {
  const book = currentResults[index];
  const exists = savedBooks.some((item) => item.id === book.id); //some - начинает по очереди перебирать все книги

  if (exists) {
    showStatus("Bu kitob allaqachon ro‘yxatingizda bor!", "warning");
    return;
  }

  savedBooks.unshift(book);
  syncStorage();
  renderSavedBooks();
  showStatus(`✅ «${book.title}» ro‘yxatga qo‘shildi.`, "info");
};
// .splice - это метод массива, который удаляет из списка один конкретный элемент по его порядковому номеру
window.deleteResult = function (index) {
  currentResults.splice(index, 1);
  renderSearchResults();
};

window.deleteSavedBook = function (index) {
  savedBooks.splice(index, 1);
  syncStorage();
  renderSavedBooks();
};

window.deleteHistoryItem = function (index) {
  searchHistory.splice(index, 1);
  syncStorage();
  renderHistory();
};

window.repeatSearch = function (index) {
  const query = searchHistory[index];
  searchInput.value = query;
  fetchBooks(query);
};

renderHistory();
renderSearchResults();
renderSavedBooks();
