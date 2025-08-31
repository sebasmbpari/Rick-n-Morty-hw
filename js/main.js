// ===== APLICACIÓN PRINCIPAL RICK AND MORTY =====

/**
 * Clase principal de la aplicación
 */
class RickAndMortyApp {
  constructor() {
    this.currentPage = 1;
    this.currentFilters = {
      name: '',
      status: '',
      species: ''
    };
    this.characters = [];
    this.totalPages = 1;
    this.totalCharacters = 0;
    this.currentCharacterIndex = 0;
    this.allSpecies = [];
    this.showingFavorites = false;
    this.allCharacters = [];
    this.allEpisodes = [];
    this.episodeCharacters = null;
    this.episodes = [];
    this.currentEpisodeCharacters = null;
    
    // Añadir estas propiedades
    this.isLoading = false;
    this.hasMorePages = true;
    
    // Referencias a elementos del DOM
    this.elements = {};
    
    // Managers
    this.themeManager = new Utils.ThemeManager();
    
    this.init();
  }

  /**
   * Inicializa la aplicación
   */
  async init() {
    try {
      this.bindElements();
      this.bindEvents();
      await this.loadInitialData();
      this.setupBackToTop();
    } catch (error) {
      console.error('Error al inicializar la aplicación:', error);
      Utils.showError('Error al cargar la aplicación. Por favor, recarga la página.');
    }
  }

  /**
   * Vincula elementos del DOM
   */
  bindElements() {
    this.elements = {
      // Búsqueda y filtros
      searchInput: document.getElementById('searchInput'),
      searchBtn: document.getElementById('searchBtn'),
      statusFilter: document.getElementById('statusFilter'),
      speciesFilter: document.getElementById('speciesFilter'),
      clearFilters: document.getElementById('clearFilters'),
      
      // Resultados
      resultsCount: document.getElementById('resultsCount'),
      charactersGrid: document.getElementById('charactersGrid'),
      
      // Loading y errores
      loadingSpinner: document.getElementById('loadingSpinner'),
      errorMessage: document.getElementById('errorMessage'),
      retryBtn: document.getElementById('retryBtn'),
      
      // Modal
      modalOverlay: document.getElementById('modalOverlay'),
      characterModal: document.getElementById('characterModal'),
      modalContent: document.getElementById('modalContent'),
      modalClose: document.getElementById('modalClose'),
      prevCharacter: document.getElementById('prevCharacter'),
      nextCharacter: document.getElementById('nextCharacter'),
      
      // Tema y navegación
      themeToggle: document.getElementById('themeToggle'),
      backToTop: document.getElementById('backToTop'),
      
      // Favoritos
      favoritesFilter: document.getElementById('favoritesFilter'),
      
      // Loader para scroll infinito
      infiniteScrollLoader: document.getElementById('infiniteScrollLoader'),

      // Filtro de episodios
      episodeFilter: document.getElementById('episodeFilter')
    };
  }

  /**
   * Vincula eventos
   */
  bindEvents() {
    // Búsqueda
    const debouncedSearch = Utils.debounce(() => this.handleSearch(), 500);
    this.elements.searchInput.addEventListener('input', debouncedSearch);
    this.elements.searchBtn.addEventListener('click', () => this.handleSearch());
    
    // Enter en búsqueda
    this.elements.searchInput.addEventListener('keypress', (e) => {
      if (Utils.KeyboardManager.isEnterKey(e)) {
        this.handleSearch();
      }
    });
    
    // Filtros
    this.elements.statusFilter.addEventListener('change', () => this.handleFilterChange());
    this.elements.speciesFilter.addEventListener('change', () => this.handleFilterChange());
    this.elements.clearFilters.addEventListener('click', () => this.clearAllFilters());
    
    // Modal
    this.elements.modalClose.addEventListener('click', () => this.closeModal());
    this.elements.modalOverlay.addEventListener('click', (e) => {
      if (e.target === this.elements.modalOverlay) {
        this.closeModal();
      }
    });
    
    // Navegación en modal
    this.elements.prevCharacter.addEventListener('click', () => this.showPreviousCharacter());
    this.elements.nextCharacter.addEventListener('click', () => this.showNextCharacter());
    
    // Tema
    this.elements.themeToggle.addEventListener('click', () => this.themeManager.toggle());
    
    // Reintentar
    this.elements.retryBtn.addEventListener('click', () => this.loadCharacters());
    
    // Back to top
    this.elements.backToTop.addEventListener('click', () => Utils.scrollToTop());
    
    // Teclado global
    document.addEventListener('keydown', (e) => this.handleGlobalKeyboard(e));
    
    // Scroll para back to top
    const throttledScroll = Utils.throttle(() => this.handleScroll(), 100);
    window.addEventListener('scroll', throttledScroll);
    
    // Agregar el event listener para el botón de ver favoritos
    this.elements.favoritesFilter.addEventListener('click', () => this.toggleFavoritesFilter());
    
    // Agregar observer para scroll infinito
    this.setupInfiniteScroll();
    
    this.elements.episodeFilter.addEventListener('change', () => this.handleEpisodeChange());
  }

  setupInfiniteScroll() {
    const options = {
      root: null,
      rootMargin: '100px',
      threshold: 0.1
    };

    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting && !this.isLoading && this.hasMorePages) {
          this.loadMoreCharacters();
        }
      });
    }, options);

    if (this.elements.infiniteScrollLoader) {
      observer.observe(this.elements.infiniteScrollLoader);
    }
  }

  /**
   * Carga datos iniciales
   */
  async loadInitialData() {
    Utils.showLoading();
    try {
      // Cargar episodios y especies en paralelo
      const [episodes] = await Promise.all([
        api.getAllEpisodes(),
        this.loadSpecies()
      ]);
      
      this.episodes = episodes;
      this.populateEpisodesFilter();
      await this.loadCharacters();
    } catch (error) {
      console.error('Error loading initial data:', error);
      Utils.showError('Error cargando datos iniciales');
    }
    Utils.hideLoading();
  }

  /**
   * Carga las especies para el filtro
   */
  async loadSpecies() {
    try {
      this.allSpecies = await api.getAllSpecies();
      this.populateSpeciesFilter();
    } catch (error) {
      console.warn('Error al cargar especies:', error);
    }
  }

  /**
   * Puebla el filtro de especies
   */
  populateSpeciesFilter() {
    const speciesFilter = this.elements.speciesFilter;
    
    // Limpiar opciones existentes (excepto la primera)
    while (speciesFilter.children.length > 1) {
      speciesFilter.removeChild(speciesFilter.lastChild);
    }
    
    // Agregar especies
    this.allSpecies.forEach(species => {
      const option = document.createElement('option');
      option.value = species;
      option.textContent = species;
      speciesFilter.appendChild(option);
    });
  }

  /**
   * Puebla el filtro de episodios
   */
  populateEpisodesFilter() {
    const episodeFilter = this.elements.episodeFilter;
    
    // Ordenar episodios por número
    const sortedEpisodes = [...this.episodes].sort((a, b) => {
      return a.episode.localeCompare(b.episode);
    });

    // Poblar el select
    sortedEpisodes.forEach(episode => {
      const option = document.createElement('option');
      option.value = episode.id;
      option.textContent = `${episode.episode} - ${episode.name}`;
      episodeFilter.appendChild(option);
    });
  }

  /**
   * Carga personajes según filtros actuales
   */
  async loadCharacters() {
    if (this.currentPage === 1) {
      this.characters = [];
      Utils.showLoading();
      Utils.hideError();
    }

    this.isLoading = true;

    try {
      const response = await api.searchCharacters(this.currentFilters, this.currentPage);
      let characters = response.results;

      // Filtrar por episodio si hay uno seleccionado
      if (this.currentEpisodeCharacters) {
        characters = characters.filter(char => 
          this.currentEpisodeCharacters.has(char.id.toString())
        );
      }

      this.hasMorePages = this.currentEpisodeCharacters ? false : response.info.pages > this.currentPage;
      this.characters = this.currentPage === 1 ? characters : [...this.characters, ...characters];
      
      // Si estamos en modo favoritos, filtrar favoritos
      if (this.showingFavorites) {
        this.characters = this.characters.filter(char => isFavorite(char.id));
        this.totalCharacters = this.characters.length;
        this.hasMorePages = false;
      }
      
      this.renderCharacters();
      this.updateResultsDisplay();
      
    } catch (error) {
      console.error('Error al cargar personajes:', error);
      Utils.showError(APIHelpers.handleAPIError(error));
    } finally {
      Utils.hideLoading();
      this.isLoading = false;
      this.updateInfiniteScrollLoader();
    }
  }

  async loadMoreCharacters() {
    if (this.isLoading || !this.hasMorePages) return;
    
    this.currentPage++;
    await this.loadCharacters();
  }

  updateInfiniteScrollLoader() {
    if (this.elements.infiniteScrollLoader) {
      if (!this.hasMorePages) {
        this.elements.infiniteScrollLoader.innerHTML = '<p>No hay más personajes para cargar</p>';
      }
      this.elements.infiniteScrollLoader.classList.toggle('visible', this.hasMorePages);
    }
  }

  /**
   * Renderiza las tarjetas de personajes
   */
  renderCharacters() {
    const grid = this.elements.charactersGrid;
    
    if (this.currentPage === 1) {
      grid.innerHTML = '';
    }
    
    if (this.characters.length === 0 && this.currentPage === 1) {
      const noResults = Utils.createElement('div', {
        className: 'no-results text-center'
      }, `
        <h3>No se encontraron personajes</h3>
        <p>Intenta ajustar tus filtros de búsqueda</p>
      `);
      grid.appendChild(noResults);
      return;
    }
    
    // Solo renderizar los nuevos personajes
    const startIndex = (this.currentPage - 1) * 20;
    const newCharacters = this.characters.slice(startIndex);
    
    newCharacters.forEach((character, index) => {
      const card = this.createCharacterCard(character, startIndex + index);
      grid.appendChild(card);
    });
  }

  /**
   * Crea una tarjeta de personaje
   * @param {Object} character - Datos del personaje
   * @param {number} index - Índice del personaje
   * @returns {HTMLElement} Tarjeta del personaje
   */
  createCharacterCard(character, index) {
    const card = Utils.createElement('div', {
      className: 'character-card fade-in',
      dataset: { characterId: character.id, index }
    });
    
    const statusClass = Utils.getStatusClass(character.status);
    const formattedStatus = Utils.formatStatus(character.status);
    const isFav = isFavorite(character.id);
    
    card.innerHTML = `
      <img class="character-image" src="${character.image}" alt="${character.name}" loading="lazy">
      <div class="character-info">
        <h3 class="character-name">${character.name}</h3>
        <div class="character-details">
          <div class="character-detail">
            <span class="status-indicator ${statusClass}"></span>
            <span>${formattedStatus}</span>
          </div>
          <div class="character-detail">
            <strong>Especie:</strong> ${character.species}
          </div>
          <div class="character-detail">
            <strong>Origen:</strong> ${character.origin.name}
          </div>
        </div>
        <div class="card-buttons">
          <button class="detail-btn" data-character-id="${character.id}" data-index="${index}">
            Ver Detalles
          </button>
          <button class="favorite-btn ${isFav ? 'active' : ''}" data-character-id="${character.id}">
            ${isFav ? 'Quitar de favoritos' : 'Agregar a favoritos'}
          </button>
        </div>
      </div>
    `;
    
    // Event listeners para los botones
    const detailBtn = card.querySelector('.detail-btn');
    const favoriteBtn = card.querySelector('.favorite-btn');
    
    detailBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.showCharacterModal(character, index);
    });
    
    favoriteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const characterId = parseInt(e.target.dataset.characterId);
      
      if (isFavorite(characterId)) {
        removeFromFavorites(characterId);
        e.target.classList.remove('active');
        e.target.textContent = 'Agregar a favoritos';
        
        // Si estamos en modo favoritos, actualizar la lista
        if (this.showingFavorites) {
          this.characters = this.characters.filter(char => char.id !== characterId);
          this.totalCharacters = this.characters.length;
          this.renderCharacters();
          this.updateResultsDisplay();
        }
      } else {
        addToFavorites(characterId);
        e.target.classList.add('active');
        e.target.textContent = 'Quitar de favoritos';
      }
    });
    
    return card;
  }

  /**
   * Muestra el modal de detalles del personaje
   * @param {Object} character - Datos del personaje
   * @param {number} index - Índice del personaje
   */
  async showCharacterModal(character, index) {
    this.currentCharacterIndex = index;
    
    try {
      // Mostrar información básica inmediatamente
      this.renderBasicCharacterInfo(character);
      this.openModal();
      
      // Cargar información adicional
      await this.loadCharacterDetails(character);
      
    } catch (error) {
      console.error('Error al mostrar detalles del personaje:', error);
      Utils.showError('Error al cargar los detalles del personaje.');
    }
  }

  /**
   * Renderiza información básica del personaje en el modal
   * @param {Object} character - Datos del personaje
   */
  renderBasicCharacterInfo(character) {
    const statusClass = Utils.getStatusClass(character.status);
    const formattedStatus = Utils.formatStatus(character.status);
    const formattedGender = Utils.formatGender(character.gender);
    
    this.elements.modalContent.innerHTML = `
      <div class="modal-character">
        <img class="modal-character-image" src="${character.image}" alt="${character.name}">
        <div class="modal-character-details">
          <div class="modal-character-info">
            <div class="info-group">
              <div class="info-label">Nombre</div>
              <div class="info-value">${character.name}</div>
            </div>
            <div class="info-group">
              <div class="info-label">Estado</div>
              <div class="info-value">
                <span class="status-indicator ${statusClass}"></span>
                ${formattedStatus}
              </div>
            </div>
            <div class="info-group">
              <div class="info-label">Especie</div>
              <div class="info-value">${character.species}</div>
            </div>
            <div class="info-group">
              <div class="info-label">Género</div>
              <div class="info-value">${formattedGender}</div>
            </div>
            <div class="info-group">
              <div class="info-label">Origen</div>
              <div class="info-value">${character.origin.name}</div>
            </div>
            <div class="info-group">
              <div class="info-label">Ubicación actual</div>
              <div class="info-value">${character.location.name}</div>
            </div>
          </div>
        </div>
      </div>
      <div class="loading-episodes">
        <div class="spinner"></div>
        <p>Cargando episodios...</p>
      </div>
    `;
  }

  /**
   * Carga detalles adicionales del personaje
   * @param {Object} character - Datos del personaje
   */
  async loadCharacterDetails(character) {
    try {
      // Obtener IDs de episodios
      const episodeIds = APIHelpers.extractEpisodeIds(character.episode);
      
      if (episodeIds.length > 0) {
        // Cargar primeros 5 episodios
        const episodesToLoad = episodeIds.slice(0, 5);
        const episodes = await api.getMultipleEpisodes(episodesToLoad);
        
        this.renderEpisodes(episodes, character.episode.length);
      } else {
        this.renderNoEpisodes();
      }
      
    } catch (error) {
      console.error('Error al cargar episodios:', error);
      this.renderEpisodeError();
    }
  }

  /**
   * Renderiza la lista de episodios
   * @param {Array} episodes - Lista de episodios
   * @param {number} totalEpisodes - Total de episodios
   */
  renderEpisodes(episodes, totalEpisodes) {
    const loadingEpisodes = this.elements.modalContent.querySelector('.loading-episodes');
    if (loadingEpisodes) {
      loadingEpisodes.remove();
    }
    
    const episodesSection = Utils.createElement('div', {
      className: 'episodes-list'
    });
    
    episodesSection.innerHTML = `
      <h4 class="episodes-title">Episodios (${totalEpisodes} total, mostrando primeros 5)</h4>
      ${episodes.map(episode => `
        <div class="episode-item">
          ${APIHelpers.formatEpisode(episode)}
        </div>
      `).join('')}
    `;
    
    this.elements.modalContent.appendChild(episodesSection);
  }

  /**
   * Renderiza mensaje cuando no hay episodios
   */
  renderNoEpisodes() {
    const loadingEpisodes = this.elements.modalContent.querySelector('.loading-episodes');
    if (loadingEpisodes) {
      loadingEpisodes.innerHTML = '<p>No hay episodios disponibles</p>';
    }
  }

  /**
   * Renderiza error al cargar episodios
   */
  renderEpisodeError() {
    const loadingEpisodes = this.elements.modalContent.querySelector('.loading-episodes');
    if (loadingEpisodes) {
      loadingEpisodes.innerHTML = '<p>Error al cargar episodios</p>';
    }
  }

  /**
   * Abre el modal
   */
  openModal() {
    this.elements.modalOverlay.classList.add('active');
    document.body.style.overflow = 'hidden';
    this.updateModalNavigation();
  }

  /**
   * Cierra el modal
   */
  closeModal() {
    this.elements.modalOverlay.classList.remove('active');
    document.body.style.overflow = '';
  }

  /**
   * Muestra el personaje anterior en el modal
   */
  showPreviousCharacter() {
    if (this.currentCharacterIndex > 0) {
      const prevIndex = this.currentCharacterIndex - 1;
      const prevCharacter = this.characters[prevIndex];
      this.showCharacterModal(prevCharacter, prevIndex);
    }
  }

  /**
   * Muestra el siguiente personaje en el modal
   */
  showNextCharacter() {
    if (this.currentCharacterIndex < this.characters.length - 1) {
      const nextIndex = this.currentCharacterIndex + 1;
      const nextCharacter = this.characters[nextIndex];
      this.showCharacterModal(nextCharacter, nextIndex);
    }
  }

  /**
   * Actualiza la navegación del modal
   */
  updateModalNavigation() {
    this.elements.prevCharacter.disabled = this.currentCharacterIndex === 0;
    this.elements.nextCharacter.disabled = this.currentCharacterIndex === this.characters.length - 1;
  }

  /**
   * Actualiza la visualización de resultados
   */
  updateResultsDisplay() {
    const episodeId = this.elements.episodeFilter.value;
    const episodeName = episodeId ? 
      this.elements.episodeFilter.options[this.elements.episodeFilter.selectedIndex].text : 
      '';

    if (this.totalCharacters === 0) {
      this.elements.resultsCount.textContent = 'No se encontraron personajes';
    } else {
      let message = `Mostrando ${this.characters.length} de ${this.totalCharacters} personajes`;
      if (episodeId) {
        message += ` en el episodio "${episodeName}"`;
      }
      this.elements.resultsCount.textContent = message;
    }
  }

  /**
   * Maneja eventos globales del teclado
   * @param {KeyboardEvent} e - Evento de teclado
   */
  handleGlobalKeyboard(e) {
    // Cerrar modal con Escape
    if (Utils.KeyboardManager.isEscapeKey(e) && this.elements.modalOverlay.classList.contains('active')) {
      this.closeModal();
    }
    
    // Navegación en modal con flechas
    if (this.elements.modalOverlay.classList.contains('active')) {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        this.showPreviousCharacter();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        this.showNextCharacter();
      }
    }
  }

  /**
   * Maneja el scroll para mostrar/ocultar botón back to top
   */
  handleScroll() {
    const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
    
    if (scrollTop > 300) {
      this.elements.backToTop.classList.add('visible');
    } else {
      this.elements.backToTop.classList.remove('visible');
    }
  }

  /**
   * Configura el botón back to top
   */
  setupBackToTop() {
    this.handleScroll(); // Verificar posición inicial
  }

  /**
   * Activa o desactiva el filtro de favoritos
   */
  toggleFavoritesFilter() {
    this.showingFavorites = !this.showingFavorites;
    this.elements.favoritesFilter.classList.toggle('active');
    
    if (this.showingFavorites) {
      // Guardar los personajes actuales
      this.allCharacters = [...this.characters];
      // Filtrar solo los favoritos
      this.characters = this.characters.filter(char => isFavorite(char.id));
      this.elements.favoritesFilter.textContent = 'Ver todos';
      
      // Desactivar scroll infinito en modo favoritos
      this.hasMorePages = false;
      this.updateInfiniteScrollLoader();
    } else {
      // Restaurar todos los personajes y configuración
      this.characters = [...this.allCharacters];
      this.elements.favoritesFilter.textContent = 'Ver favoritos';
      
      // Reactivar scroll infinito
      this.hasMorePages = this.currentPage < this.totalPages;
      this.updateInfiniteScrollLoader();
    }

    // Actualizar visualización
    this.renderCharacters();
    this.updateResultsDisplay();
  }

  async handleSearch() {
    const searchTerm = this.elements.searchInput.value.trim();
    this.currentFilters.name = searchTerm;
    // Resetear la paginación
    this.currentPage = 1;
    this.characters = [];
    this.hasMorePages = true;
    await this.loadCharacters();
  }

  async handleFilterChange() {
    // Actualizar otros filtros
    this.currentFilters.status = this.elements.statusFilter.value;
    this.currentFilters.species = this.elements.speciesFilter.value;
    
    const episodeId = this.elements.episodeFilter.value;
    
    // Si hay un episodio seleccionado, obtener sus personajes
    if (episodeId) {
      try {
        const characterIds = await api.getCharactersByEpisode(episodeId);
        this.episodeCharacters = new Set(characterIds);
      } catch (error) {
        console.error('Error al cargar personajes del episodio:', error);
        this.episodeCharacters = null;
      }
    } else {
      this.episodeCharacters = null;
    }
    
    // Resetear paginación
    this.currentPage = 1;
    this.characters = [];
    this.hasMorePages = true;
    await this.loadCharacters();
  }

  async handleEpisodeChange() {
    const episodeId = this.elements.episodeFilter.value;
    
    if (episodeId) {
      Utils.showLoading();
      try {
        const characterIds = await api.getCharactersByEpisode(episodeId);
        this.currentEpisodeCharacters = new Set(characterIds);
      } catch (error) {
        console.error('Error loading episode characters:', error);
        this.currentEpisodeCharacters = null;
      }
    } else {
      this.currentEpisodeCharacters = null;
    }

    this.currentPage = 1;
    this.characters = [];
    this.hasMorePages = true;
    await this.loadCharacters();
    Utils.hideLoading();
  }

  async clearAllFilters() {
    // Limpiar inputs y selects
    this.elements.searchInput.value = '';
    this.elements.statusFilter.value = '';
    this.elements.speciesFilter.value = '';
    this.elements.episodeFilter.value = '';
    
    // Resetear filtros
    this.currentFilters = {
      name: '',
      status: '',
      species: ''
    };
    
    // Resetear paginación
    this.currentPage = 1;
    this.characters = [];
    this.hasMorePages = true;
    this.episodeCharacters = null;
    this.currentEpisodeCharacters = null;
    
    // Recargar personajes
    await this.loadCharacters();
  }
}

// Inicializar la aplicación cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', () => {
  window.app = new RickAndMortyApp();
});

// Manejar errores globales
window.addEventListener('error', (e) => {
  console.error('Error global:', e.error);
  Utils.showError('Ha ocurrido un error inesperado. Por favor, recarga la página.');
});

// Manejar errores de promesas no capturadas
window.addEventListener('unhandledrejection', (e) => {
  console.error('Promesa rechazada no manejada:', e.reason);
  Utils.showError('Error de conexión. Por favor, verifica tu conexión a internet.');
});
