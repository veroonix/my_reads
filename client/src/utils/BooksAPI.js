import { fetchWithAuth } from "../utils/authFetch"
import { apiUrl } from "../utils/api"


const headers = {
  //Accept: "application/json",
  "Content-Type": "application/json"
};

const renderBookStatus = (book) => {
  if (book.source === "google") {
    return "Добавить в...";
  } else if (book.source === "database") {
    return book.status; // Например, "Читаю", "Прочитана"
  } else {
    return "Неизвестный источник";
  }
};

//Поиск книги
export const searchBook = async (title) => {
  try {
    const data = await fetchWithAuth(apiUrl(`/books/search?title=${encodeURIComponent(title)}`), {
      method: "GET",
      headers: { "Content-Type": "application/json" },
    });

    // Применяем renderBookStatus для установки поля status, сохраняя все остальные свойства
    const modifiedResult = (data?.items || []).map((book) => ({
      ...book,
      status: renderBookStatus(book),
    }));

    return modifiedResult;
  } catch (error) {
    console.error("Ошибка поиска книги:", error);
    throw error;
  }
};


