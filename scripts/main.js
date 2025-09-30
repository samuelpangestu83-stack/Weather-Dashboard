class WeatherDashboard {
    constructor() {
        this.apiKey = '0586261f860b9b79aaa048d992613342';
        this.currentUnit = 'metric';
        this.currentTheme = 'light';
        this.currentLocation = null;
        this.recentSearches = [];
        this.searchTimeout = null;
        this.map = null;
        this.marker = null;

        this.init();
    }

    init() {
        this.loadPreferences();
        this.setupEventListeners();
        this.updateTheme();
        this.updateUnitDisplay();
        this.initializeMap();
        this.getCurrentLocationWeather();
    }

    initializeMap() {
        // Inisialisasi peta dengan default lokasi Jakarta
        this.map = L.map('map').setView([-6.2000, 106.8167], 10);
        
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap contributors'
        }).addTo(this.map);
    }

    setupEventListeners() {
        // Search form
        document.getElementById('weather-search').addEventListener('submit', (e) => {
            e.preventDefault();
            const city = document.getElementById('search-input').value.trim();
            if (city) {
                this.searchWeather(city);
            }
        });

        // Search input with debouncing
        document.getElementById('search-input').addEventListener('input', (e) => {
            clearTimeout(this.searchTimeout);
            const query = e.target.value.trim();
            if (query.length > 2) {
                this.searchTimeout = setTimeout(() => {
                    this.getSearchSuggestions(query);
                }, 300);
            } else {
                this.hideSearchSuggestions();
            }
        });

        // Theme toggle
        document.getElementById('theme-toggle').addEventListener('click', () => {
            this.toggleTheme();
        });

        // Unit toggle
        document.getElementById('unit-toggle').addEventListener('click', () => {
            this.toggleUnit();
        });

        // Modal close
        document.querySelector('.modal-close').addEventListener('click', () => {
            this.hideModal();
        });

        document.getElementById('modal').addEventListener('click', (e) => {
            if (e.target.id === 'modal') {
                this.hideModal();
            }
        });
    }

    getWeatherType(weatherMain) {
        const main = weatherMain.toLowerCase();
        if (main.includes('clear')) return 'clear';
        if (main.includes('cloud')) return 'clouds';
        if (main.includes('rain') || main.includes('drizzle')) return 'rain';
        if (main.includes('thunder')) return 'thunderstorm';
        if (main.includes('snow')) return 'snow';
        if (main.includes('mist') || main.includes('fog') || main.includes('haze')) return 'mist';
        return 'clouds';
    }

    updateBackground(weatherType) {
        document.body.setAttribute('data-weather', weatherType);
    }

    async getCurrentLocationWeather() {
        if (navigator.geolocation) {
            try {
                const position = await new Promise((resolve, reject) => {
                    navigator.geolocation.getCurrentPosition(resolve, reject, {
                        timeout: 10000,
                        enableHighAccuracy: true
                    });
                });

                const { latitude, longitude } = position.coords;
                await this.getWeatherByCoords(latitude, longitude);
            } catch (error) {
                console.log('Geolocation failed, using default location');
                await this.getWeatherByCity('Jakarta');
            }
        } else {
            await this.getWeatherByCity('Jakarta');
        }
    }

    async getWeatherByCity(city) {
        try {
            this.showLoading('current');
            const response = await fetch(
                `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&appid=${this.apiKey}&units=${this.currentUnit}`
            );

            if (!response.ok) {
                throw new Error(`Weather data not found: ${response.status}`);
            }

            const data = await response.json();
            this.currentLocation = data;
            this.displayCurrentWeather(data);
            this.updateMap(data.coord.lat, data.coord.lon, data.name);
            this.getForecastByCity(city);
        } catch (error) {
            this.showError('Current weather', error.message);
        }
    }

    async getWeatherByCoords(lat, lon) {
        try {
            this.showLoading('current');
            const response = await fetch(
                `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${this.apiKey}&units=${this.currentUnit}`
            );

            if (!response.ok) {
                throw new Error(`Weather data not found: ${response.status}`);
            }

            const data = await response.json();
            this.currentLocation = data;
            this.displayCurrentWeather(data);
            this.updateMap(data.coord.lat, data.coord.lon, data.name);
            this.getForecastByCoords(lat, lon);
        } catch (error) {
            this.showError('Current weather', error.message);
        }
    }

    updateMap(lat, lon, cityName) {
        if (this.marker) {
            this.map.removeLayer(this.marker);
        }

        this.marker = L.marker([lat, lon]).addTo(this.map)
            .bindPopup(`${cityName}`)
            .openPopup();

        this.map.setView([lat, lon], 12);
    }

    async getForecastByCity(city) {
        try {
            this.showLoading('forecast');
            const response = await fetch(
                `https://api.openweathermap.org/data/2.5/forecast?q=${encodeURIComponent(city)}&appid=${this.apiKey}&units=${this.currentUnit}`
            );

            if (!response.ok) {
                throw new Error(`Forecast data not found: ${response.status}`);
            }

            const data = await response.json();
            this.displayForecast(data);
            this.displayHourlyForecast(data);
        } catch (error) {
            this.showError('Forecast', error.message);
        }
    }

    async getForecastByCoords(lat, lon) {
        try {
            this.showLoading('forecast');
            const response = await fetch(
                `https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}&appid=${this.apiKey}&units=${this.currentUnit}`
            );

            if (!response.ok) {
                throw new Error(`Forecast data not found: ${response.status}`);
            }

            const data = await response.json();
            this.displayForecast(data);
            this.displayHourlyForecast(data);
        } catch (error) {
            this.showError('Forecast', error.message);
        }
    }

    async getSearchSuggestions(query) {
        try {
            const response = await fetch(
                `https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(query)}&limit=5&appid=${this.apiKey}`
            );

            if (!response.ok) {
                throw new Error('Search suggestions not available');
            }

            const data = await response.json();
            this.displaySearchSuggestions(data);
        } catch (error) {
            this.hideSearchSuggestions();
        }
    }

    displaySearchSuggestions(suggestions) {
        const container = document.getElementById('search-suggestions');
        if (suggestions && suggestions.length > 0) {
            const html = suggestions.map(suggestion => `
                <div class="suggestion-item" data-city="${suggestion.name}" data-country="${suggestion.country}">
                    ${suggestion.name}, ${suggestion.country}
                </div>
            `).join('');

            container.innerHTML = html;
            container.classList.add('show');

            container.querySelectorAll('.suggestion-item').forEach(item => {
                item.addEventListener('click', () => {
                    const city = item.getAttribute('data-city');
                    document.getElementById('search-input').value = city;
                    this.searchWeather(city);
                    this.hideSearchSuggestions();
                });
            });
        } else {
            this.hideSearchSuggestions();
        }
    }

    hideSearchSuggestions() {
        document.getElementById('search-suggestions').classList.remove('show');
    }

    displayCurrentWeather(data) {
        const weatherType = this.getWeatherType(data.weather[0].main);
        this.updateBackground(weatherType);

        const container = document.getElementById('current-weather-content');
        const weatherIcon = this.getWeatherIcon(data.weather[0].icon);
        const unitSymbol = this.currentUnit === 'metric' ? '°C' : '°F';

        const html = `
            <div class="weather-main">
                <div class="weather-icon">${weatherIcon}</div>
                <div class="weather-temp">${Math.round(data.main.temp)}${unitSymbol}</div>
                <div class="weather-location">${data.name}, ${data.sys.country}</div>
                <div class="weather-condition">${data.weather[0].main}</div>
            </div>
            <div class="weather-details">
                <div class="weather-detail">
                    <div class="weather-detail-label">Feels Like</div>
                    <div class="weather-detail-value">${Math.round(data.main.feels_like)}${unitSymbol}</div>
                </div>
                <div class="weather-detail">
                    <div class="weather-detail-label">Humidity</div>
                    <div class="weather-detail-value">${data.main.humidity}%</div>
                </div>
                <div class="weather-detail">
                    <div class="weather-detail-label">Wind</div>
                    <div class="weather-detail-value">${data.wind.speed} ${this.currentUnit === 'metric' ? 'm/s' : 'mph'}</div>
                </div>
                <div class="weather-detail">
                    <div class="weather-detail-label">Pressure</div>
                    <div class="weather-detail-value">${data.main.pressure} hPa</div>
                </div>
            </div>
        `;

        container.innerHTML = html;
        this.hideLoading('current');
    }

    displayForecast(data) {
        const container = document.getElementById('forecast-content');
        const dailyForecasts = this.groupForecastByDay(data.list);

        const html = dailyForecasts.slice(0, 5).map(day => {
            const date = new Date(day.dt * 1000);
            const dayName = date.toLocaleDateString('en-US', { weekday: 'short' });
            const monthDay = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
            const weatherIcon = this.getWeatherIcon(day.weather[0].icon);

            return `
                <div class="forecast-item" data-forecast='${JSON.stringify(day)}'>
                    <div class="forecast-date">${dayName}<br>${monthDay}</div>
                    <div class="forecast-icon">${weatherIcon}</div>
                    <div class="forecast-condition">${day.weather[0].main}</div>
                    <div class="forecast-temp">${Math.round(day.main.temp_max)}°</div>
                </div>
            `;
        }).join('');

        container.innerHTML = html;
        this.hideLoading('forecast');
    }

    displayHourlyForecast(data) {
        const container = document.getElementById('hourly-content');
        const hourlyForecasts = data.list.slice(0, 12);

        const html = hourlyForecasts.map(hour => {
            const time = new Date(hour.dt * 1000);
            const hourStr = time.toLocaleTimeString('en-US', { hour: 'numeric', hour12: true });
            const weatherIcon = this.getWeatherIcon(hour.weather[0].icon);

            return `
                <div class="hourly-item">
                    <div class="hourly-time">${hourStr}</div>
                    <div class="hourly-icon">${weatherIcon}</div>
                    <div class="hourly-temp">${Math.round(hour.main.temp)}°</div>
                </div>
            `;
        }).join('');

        container.innerHTML = html;
        this.hideLoading('hourly');
    }

    groupForecastByDay(forecastList) {
        const daily = {};
        forecastList.forEach(item => {
            const date = new Date(item.dt * 1000).toDateString();
            if (!daily[date]) {
                daily[date] = {
                    ...item,
                    temp_max: item.main.temp_max,
                    temp_min: Math.min(item.main.temp_min, item.main.temp_min),
                    count: 1
                };
            } else {
                daily[date].temp_max = Math.max(daily[date].temp_max, item.main.temp_max);
                daily[date].temp_min = Math.min(daily[date].temp_min, item.main.temp_min);
                daily[date].count++;
            }
        });

        return Object.values(daily);
    }

    getWeatherIcon(iconCode) {
        const iconMap = {
            '01d': '☀️', '01n': '🌙',
            '02d': '⛅', '02n': '⛅',
            '03d': '☁️', '03n': '☁️',
            '04d': '☁️', '04n': '☁️',
            '09d': '🌧️', '09n': '🌧️',
            '10d': '🌦️', '10n': '🌦️',
            '11d': '⛈️', '11n': '⛈️',
            '13d': '❄️', '13n': '❄️',
            '50d': '🌫️', '50n': '🌫️'
        };
        return iconMap[iconCode] || '🌤️';
    }

    async searchWeather(city) {
        await this.getWeatherByCity(city);
        document.getElementById('search-input').value = '';
        this.hideSearchSuggestions();
    }

    toggleTheme() {
        this.currentTheme = this.currentTheme === 'light' ? 'dark' : 'light';
        this.updateTheme();
        this.savePreferences();
    }

    updateTheme() {
        document.documentElement.setAttribute('data-theme', this.currentTheme);
        const themeIcon = document.querySelector('.theme-icon');
        themeIcon.textContent = this.currentTheme === 'light' ? '🌙' : '☀️';
    }

    toggleUnit() {
        this.currentUnit = this.currentUnit === 'metric' ? 'imperial' : 'metric';
        this.updateUnitDisplay();
        if (this.currentLocation) {
            this.displayCurrentWeather(this.currentLocation);
        }
    }

    updateUnitDisplay() {
        const unitIcon = document.querySelector('.unit-icon');
        unitIcon.textContent = this.currentUnit === 'metric' ? '°C' : '°F';
    }

    loadPreferences() {
        const saved = localStorage.getItem('weatherPreferences');
        if (saved) {
            const prefs = JSON.parse(saved);
            this.currentUnit = prefs.unit || 'metric';
            this.currentTheme = prefs.theme || 'light';
        }
    }

    savePreferences() {
        const prefs = {
            unit: this.currentUnit,
            theme: this.currentTheme
        };
        localStorage.setItem('weatherPreferences', JSON.stringify(prefs));
    }

    showLoading(type) {
        const loadingId = `${type}-loading`;
        const loadingElement = document.getElementById(loadingId);
        if (loadingElement) {
            loadingElement.classList.remove('hidden');
        }
    }

    hideLoading(type) {
        const loadingId = `${type}-loading`;
        const loadingElement = document.getElementById(loadingId);
        if (loadingElement) {
            loadingElement.classList.add('hidden');
        }
    }

    showError(section, message) {
        const container = document.getElementById(`${section}-content`) || document.getElementById('current-weather-content');
        container.innerHTML = `
            <div class="error">
                ${message}
            </div>
        `;
        console.error(`Error loading ${section}:`, message);
        this.hideLoading(type);
    }

    showForecastModal(forecast) {
        const modal = document.getElementById('modal');
        const content = document.getElementById('modal-content');

        const weatherIcon = this.getWeatherIcon(forecast.weather[0].icon);
        const unitSymbol = this.currentUnit === 'metric' ? '°C' : '°F';

        content.innerHTML = `
            <div style="text-align: center; margin-bottom: 1rem;">
                <div style="font-size: 3rem; margin: 1rem 0;">${weatherIcon}</div>
                <h3>${forecast.weather[0].main}</h3>
                <p>${forecast.weather[0].description}</p>
            </div>
            <div style="display: grid; grid-template-columns: 1fr; gap: 1rem;">
                <div><strong>Temperature:</strong> ${Math.round(forecast.main.temp)}${unitSymbol}</div>
                <div><strong>Feels Like:</strong> ${Math.round(forecast.main.feels_like)}${unitSymbol}</div>
                <div><strong>Humidity:</strong> ${forecast.main.humidity}%</div>
                <div><strong>Wind Speed:</strong> ${forecast.wind.speed} ${this.currentUnit === 'metric' ? 'm/s' : 'mph'}</div>
                <div><strong>Pressure:</strong> ${forecast.main.pressure} hPa</div>
                <div><strong>Cloudiness:</strong> ${forecast.clouds.all}%</div>
            </div>
        `;

        modal.classList.add('show');
    }

    hideModal() {
        document.getElementById('modal').classList.remove('show');
    }
}

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new WeatherDashboard();
});