# Amma's Meal Helper

A stateless Spring Boot web app that picks what to cook at home. Uses Java 17, Spring Boot 3, Spring Web, and a plain HTML/CSS/JavaScript frontend served directly from Spring Boot. No database and no environment variables are required.

The fixed 27-dish catalogue lives in `DishCatalogue.java`. Your active list, cooking history, today's picks, and recent quick-add names are stored in the browser's `localStorage`:

- `amma.dishes` — active list (`[{name, effort, addedAt}]`)
- `amma.history` — cooking history (`[{date, meal, dishes}]`)
- `amma.today` — today's picks (`{date, picked: [{meal, dishes}]}`)
- `amma.recent` — quick-add history (`[{name, lastAddedAt}]`)

## Local Run

Requires Java 17+.

```powershell
.\mvnw.cmd spring-boot:run
```

Open http://localhost:8080 in your browser.

## Deploy to Render

1. Push this project to a GitHub repository.
2. In Render, create a new **Web Service** connected to your repository:
   - **Build Command**: `./mvnw clean package -DskipTests`
   - **Start Command**: `java -jar target/*.jar`
   - **Environment Variables**: none required (`PORT` is set automatically by Render)
3. Deploy.
