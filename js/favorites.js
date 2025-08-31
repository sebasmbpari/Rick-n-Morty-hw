const FAVORITES_KEY = 'rickMortyFavorites';

const getFavorites = () => {
    const favorites = localStorage.getItem(FAVORITES_KEY);
    return favorites ? JSON.parse(favorites) : [];
};

const addToFavorites = (characterId) => {
    const favorites = getFavorites();
    if (!favorites.includes(characterId)) {
        favorites.push(characterId);
        localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
    }
};

const removeFromFavorites = (characterId) => {
    const favorites = getFavorites();
    const updatedFavorites = favorites.filter(id => id !== characterId);
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(updatedFavorites));
};

const isFavorite = (characterId) => {
    const favorites = getFavorites();
    return favorites.includes(characterId);
};

// Agregar nueva función para filtrar personajes favoritos
const filterFavoriteCharacters = (characters) => {
    const favorites = getFavorites();
    return characters.filter(character => favorites.includes(character.id));
};