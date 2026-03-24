# ─── Stage 1: Build ───────────────────────────────────────────────────────────
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src

# Context root is ./MangaScanlationStudio (one level above the .csproj)
# Copy .csproj for layer-cache restore
COPY MangaScanlationStudio/*.csproj MangaScanlationStudio/
RUN dotnet restore MangaScanlationStudio/*.csproj

# Copy everything (includes MangaScanlationStudio/ and PythonScripts/)
COPY . .
RUN dotnet publish MangaScanlationStudio/*.csproj -c Release -o /app/publish --no-restore

# ─── Stage 2: Runtime ─────────────────────────────────────────────────────────
FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS runtime
WORKDIR /app

# Installa Python 3 + pip (necessari per il pipeline OCR/cleaning/typesetting)
RUN apt-get update && \
    apt-get install -y --no-install-recommends \
        python3 python3-pip python3-venv \
        libgomp1 \
        libgl1 libglib2.0-0 && \
    rm -rf /var/lib/apt/lists/*

COPY --from=build /app/publish .

# Copia gli script Python e le dipendenze
# PythonScripts è a /src/PythonScripts grazie al contesto allargato
COPY --from=build /src/PythonScripts /app/PythonScripts

# Installa PyTorch CPU-only (leggero) + dipendenze pipeline
RUN pip3 install --no-cache-dir --break-system-packages \
    torch torchvision --index-url https://download.pytorch.org/whl/cpu && \
    pip3 install --no-cache-dir --break-system-packages \
    -r /app/PythonScripts/requirements.txt

# Crea le cartelle necessarie per i file statici
RUN mkdir -p wwwroot/uploads/covers wwwroot/uploads/chapters wwwroot/uploads/raws Logs

EXPOSE 5153

ENTRYPOINT ["dotnet", "MangaScanlationStudio.dll"]
