Casting board: website copy

Files: index.html, style.css, app.js, data.json (actors and categories), photos/

Run it: unzip, then in this folder run   python3 -m http.server   and open http://localhost:8000
(Opening index.html by double-clicking won't load data.json.) To put it online, upload the whole folder to Netlify.

This copy has no logins and no shared saving: changes stay in the browser that made them.
For a team site with shared data, replace the saving code in app.js with a database such as Supabase.
Keep this folder private: it contains personal details and photos.
