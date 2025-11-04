// LaTeX Renderer.jsx
// Salve este script com a extensão .jsx na pasta Scripts\ScriptUI Panels do After Effects

(function (thisObj) {
    // Polyfill para JSON.parse e JSON.stringify
    if (typeof JSON === 'undefined') {
        JSON = {};
    }
    if (typeof JSON.stringify !== 'function') {
        JSON.stringify = function (obj) {
            var t = typeof (obj);
            if (t !== "object" || obj === null) {
                if (t === "string") obj = '"' + obj.replace(/(["\\])/g, '\\$1') + '"';
                return String(obj);
            } else {
                var json = [], isArray = (obj && obj.constructor === Array);
                for (var n in obj) {
                    var v = obj[n];
                    t = typeof (v);
                    if (t === "string") {
                        v = '"' + v.replace(/(["\\])/g, '\\$1') + '"';
                    } else if (t === "object" && v !== null) {
                        v = JSON.stringify(v);
                    }
                    json.push((isArray ? "" : '"' + n + '":') + String(v));
                }
                return (isArray ? "[" : "{") + String(json) + (isArray ? "]" : "}");
            }
        };
    }
    if (typeof JSON.parse !== 'function') {
        JSON.parse = function (s) {
            return eval('(' + s + ')');
        };
    }

    // Função para ambientes sem suporte a .trim()
    function myTrim(str) {
        return str.replace(/^\s+|\s+$/g, '');
    }

    // Função para obter o comando curl conforme o SO
    function getCurlPath() {
        if ($.os.toLowerCase().indexOf("windows") !== -1) {
            return "curl.exe"; 
        } else {
            return "curl";
        }
    }
    
    // Função para retornar somente o último segmento do caminho
    function getShortFolderName(path) {
        var parts;
        if (path.indexOf("\\") !== -1) {
            parts = path.split("\\");
        } else if (path.indexOf("/") !== -1) {
            parts = path.split("/");
        } else {
            parts = [path];
        }
        return parts[parts.length - 1];
    }
    
    // Funções para carregar e salvar as pastas recentes
    function loadRecentFolders() {
        var userDataFolder = Folder.userData;
        if (!userDataFolder || !userDataFolder.exists) {
            userDataFolder = Folder.myDocuments;
        }
        var recentFile = new File(userDataFolder.fullName + "/latex_renderer_recent.json");
        var recents = [];
        if (recentFile.exists) {
            try {
                recentFile.open('r');
                var content = recentFile.read();
                recentFile.close();
                recents = JSON.parse(content);
            } catch (e) {
                // Silently fail and reset
                recents = [];
                saveRecentFolders(recents);
            }
        }
        return recents;
    }

    function saveRecentFolders(recentArray) {
        var userDataFolder = Folder.userData;
        if (!userDataFolder || !userDataFolder.exists) {
            userDataFolder = Folder.myDocuments;
        }
        var recentFile = new File(userDataFolder.fullName + "/latex_renderer_recent.json");
        try {
            recentFile.open('w');
            recentFile.write(JSON.stringify(recentArray));
            recentFile.close();
        } catch (e) {
            // Silently fail
        }
    }

    function createLatexPanel(thisObj) {
        var panel = (thisObj instanceof Panel) ? thisObj : new Window('palette', 'LaTeX Renderer', undefined, { resizable: true });
        panel.orientation = 'column';
        panel.alignChildren = ['fill', 'top'];
        panel.margins = 15;

        // --- Variáveis para pastas ---
        var favoriteFolders = loadFavoriteFolders();
        var recentFolders = loadRecentFolders();

        // --- PAINEL DE CONFIGURAÇÕES DE SAÍDA ---
        var outputSettingsPanel = panel.add("panel", undefined, "Output Settings");
        outputSettingsPanel.orientation = "column";
        outputSettingsPanel.alignChildren = ["fill", "top"];
        outputSettingsPanel.margins = 15;

        var userHome = Folder('~').fsName;

        // Grupo de seleção de pasta
        var folderGroup = outputSettingsPanel.add("group");
        folderGroup.orientation = "row";
        folderGroup.alignChildren = ["fill", "center"];
        folderGroup.add("statictext", undefined, "Path:");
        var folderPath = folderGroup.add("edittext", undefined, "");
        folderPath.alignment = ["fill", "center"];

        var browseButton = folderGroup.add("button", undefined, "Browse");
        browseButton.onClick = function () {
            var initialFolder = (folderPath.text !== "") ? new Folder(folderPath.text) : Folder.myDocuments;
            if (!initialFolder.exists) {
                initialFolder = Folder.myDocuments;
            }
            var folder = Folder.selectDialog("Select the folder to save images", initialFolder);
            if (folder) {
                folderPath.text = folder.fsName;
                updateRecentFolders(folder.fsName);
                updateFoldersDropdown();
            }
        };

        // Grupo de pastas salvas e recentes
        var foldersDropdownGroup = outputSettingsPanel.add("group");
        foldersDropdownGroup.orientation = "row";
        foldersDropdownGroup.alignChildren = ["fill", "center"];
        foldersDropdownGroup.add("statictext", undefined, "Saved:");
        var foldersDropdown = foldersDropdownGroup.add("dropdownlist", undefined, []);
        foldersDropdown.alignment = ["fill", "center"];

        var saveFavoriteButton = foldersDropdownGroup.add("button", undefined, "Save");
        var deleteFavoriteButton = foldersDropdownGroup.add("button", undefined, "Delete");

        saveFavoriteButton.onClick = function () {
            if (folderPath.text !== "") {
                addFavoriteFolder(folderPath.text);
                updateFoldersDropdown();
                showStatus("Folder added to favorites.", "success");
            } else {
                showStatus("Please select a folder first.", "error");
            }
        };

        deleteFavoriteButton.onClick = function () {
            var sel = foldersDropdown.selection;
            if (sel && sel.data && sel.data.type === "favorite") {
                if (confirm("Delete selected favorite folder?")) {
                    favoriteFolders.splice(sel.index - recentFolders.length - 1, 1);
                    saveFavoriteFolders();
                    updateFoldersDropdown();
                    showStatus("Favorite folder deleted.", "success");
                }
            } else {
                showStatus("Select a favorite folder to delete.", "error");
            }
        };

        // Atualiza a lista de pastas recentes e persiste a alteração
        function updateRecentFolders(newPath) {
            for (var i = 0; i < recentFolders.length; i++) {
                if (recentFolders[i] === newPath) {
                    recentFolders.splice(i, 1);
                    break;
                }
            }
            recentFolders.unshift(newPath);
            if (recentFolders.length > 3) {
                recentFolders.pop();
            }
            saveRecentFolders(recentFolders);
        }

        // Atualiza o dropdown combinando recentes e favoritos com novos rótulos
        function updateFoldersDropdown() {
            foldersDropdown.removeAll();
            foldersDropdown.add("item", "Select...");
            for (var i = 0; i < recentFolders.length; i++) {
                var item = foldersDropdown.add("item", "⏰ " + getShortFolderName(recentFolders[i]));
                item.data = { path: recentFolders[i], type: "recent" };
            }
            for (var j = 0; j < favoriteFolders.length; j++) {
                var favPath = favoriteFolders[j].path;
                var exists = false;
                for (var k = 0; k < recentFolders.length; k++) {
                    if (recentFolders[k] === favPath) {
                        exists = true;
                        break;
                    }
                }
                if (!exists) {
                    var itemFav = foldersDropdown.add("item", "★ " + favoriteFolders[j].name);
                    itemFav.data = { path: favPath, type: "favorite" };
                }
            }
            foldersDropdown.selection = 0;
        }
        updateFoldersDropdown();

        foldersDropdown.onChange = function () {
            if (foldersDropdown.selection && foldersDropdown.selection.data) {
                folderPath.text = foldersDropdown.selection.data.path;
            }
        };

        // Outras configurações
        var formulaGroup = outputSettingsPanel.add("group");
        formulaGroup.orientation = "row";
        formulaGroup.add("statictext", undefined, "Formula name:");
        var formulaName = formulaGroup.add("edittext", undefined, "formula");
        formulaName.alignment = ["fill", "center"];

        var sizeGroup = outputSettingsPanel.add("group");
        sizeGroup.orientation = "row";
        sizeGroup.add("statictext", undefined, "Resolution:");
        var sizeDropdown = sizeGroup.add("dropdownlist", undefined, ["1x", "2x", "3x"]);
        sizeDropdown.selection = 1; // 2x default

        var separateElementsCheckbox = outputSettingsPanel.add("checkbox", undefined, "Import separate elements");

        // --- PAINEL DE ENTRADA LATEX ---
        var latexInputPanel = panel.add("panel", undefined, "LaTeX Code");
        latexInputPanel.orientation = "column";
        latexInputPanel.alignChildren = ["fill", "top"];
        latexInputPanel.margins = 15;

        var latexInput = latexInputPanel.add("edittext", undefined, "", { multiline: true, scrollable: true });
        latexInput.minimumSize = [100, 100];
        latexInput.alignment = ["fill", "fill"];

        var previewTimer;
        latexInput.onChanging = function() {
            if (previewTimer) {
                previewTimer.close();
            }
            previewTimer = app.setTimeout(function() {
                updatePreview();
            }, 500); // 500ms delay
        };

        var previewImage = latexInputPanel.add('image', undefined, undefined);
        previewImage.preferredSize = [400, 100];
        previewImage.alignment = ["fill", "top"];

        // Separador customizado para garantir compatibilidade
        var separatorLine = latexInputPanel.add('panel');
        separatorLine.alignment = 'fill';
        separatorLine.preferredSize.height = 2;
        separatorLine.graphics.backgroundColor = separatorLine.graphics.newBrush(separatorLine.graphics.BrushType.SOLID_COLOR, [0.3, 0.3, 0.3, 1]);

        // --- GRUPO DE AÇÕES ---
        var actionsGroup = panel.add("group");
        actionsGroup.orientation = "row";
        actionsGroup.alignChildren = ["fill", "center"];

        var generateButton = actionsGroup.add("button", undefined, "Generate");
        var batchButton = actionsGroup.add("button", undefined, "Batch Process");
        var clearButton = actionsGroup.add("button", undefined, "Clear");

        clearButton.onClick = function () {
            latexInput.text = "";
        };

        batchButton.onClick = function () {
            processBatchFile();
        };

        var statusText = panel.add("statictext", undefined, "Status: Ready", { truncate: "end" });
        statusText.alignment = ["fill", "top"];

        // --- RODAPÉ ---
        var footerGroup = panel.add("group");
        footerGroup.orientation = "row";
        footerGroup.alignment = ["center", "bottom"];
        footerGroup.spacing = 20;

        var githubLink = footerGroup.add("statictext", undefined, "GitHub Repo");
        githubLink.graphics.foregroundColor = githubLink.graphics.newPen(panel.graphics.PenType.SOLID_COLOR, [0.5, 0.5, 1, 1], 1);
        githubLink.onClick = function () {
            openUrl("https://github.com/a-barbieri/LaTeX-Renderer-for-Adobe-After-Effects");
        };

        var apiLink = footerGroup.add("statictext", undefined, "CodeCogs API");
        apiLink.graphics.foregroundColor = apiLink.graphics.newPen(panel.graphics.PenType.SOLID_COLOR, [0.5, 0.5, 1, 1], 1);
        apiLink.onClick = function () {
            openUrl("https://latex.codecogs.com");
        };

        // Função para abrir URL
        function openUrl(url) {
            var cmd = "";
            if ($.os.indexOf("Windows") !== -1) {
                cmd = "cmd.exe /c start " + url;
            } else {
                cmd = "open " + url;
            }
            system.callSystem(cmd);
        }

        // --- RESPONSIVIDADE ---
        panel.onResizing = panel.onResize = function () {
            this.layout.resize();
        };

        // Função para mostrar status com cores
        function showStatus(message, type) {
            statusText.text = message;
            if (type === "error") {
                statusText.graphics.foregroundColor = statusText.graphics.newPen(panel.graphics.PenType.SOLID_COLOR, [1, 0, 0, 1], 1);
            } else if (type === "success") {
                statusText.graphics.foregroundColor = statusText.graphics.newPen(panel.graphics.PenType.SOLID_COLOR, [0, 1, 0, 1], 1);
            } else {
                statusText.graphics.foregroundColor = statusText.graphics.newPen(panel.graphics.PenType.SOLID_COLOR, [1, 1, 1, 1], 1);
            }
            if (panel instanceof Window) {
                panel.update();
            } else {
                panel.layout.layout(true);
            }
        }

        generateButton.onClick = function () {
            if (!folderPath.text || !formulaName.text) {
                showStatus("Error: Select a destination folder and enter a formula name.", "error");
                return;
            }
            try {
                showStatus("Status: Generating image...", "info");
                if (panel instanceof Window) {
                    panel.update();
                } else {
                    panel.layout.layout(true);
                }
                var dpiOptions = { 0: "300", 1: "600", 2: "1200" };
                var selectedDPI = dpiOptions[sizeDropdown.selection.index];
                var options = {
                    dpi: selectedDPI,
                    outputFolder: folderPath.text,
                    formulaName: formulaName.text,
                    separateElements: separateElementsCheckbox.value
                };
                var latexCode = latexInput.text || "";
                if (options.separateElements) {
                    renderAndImportSeparateElements(latexCode, options, showStatus, panel);
                } else {
                    var imageFile = renderLatexToImage(latexCode, options, showStatus);
                    if (imageFile && imageFile.exists && imageFile.length > 0) {
                        showStatus("Status: Importing image...", "info");
                        importImageToComp(imageFile, options.formulaName, showStatus);
                    } else {
                        throw new Error("Error generating the image. Check the LaTeX code.");
                    }
                }
                showStatus("Status: Completed!", "success");
            } catch (e) {
                showStatus("Error: " + e.toString(), "error");
            }
        };

        panel.layout.layout(true);
        if (panel instanceof Window) {
            panel.center();
            panel.show();
        }

        // --- Funções de favoritos (mantidas) ---
        function loadFavoriteFolders() {
            var userDataFolder = Folder.userData;
            if (!userDataFolder || !userDataFolder.exists) {
                userDataFolder = Folder.myDocuments;
            }
            var configFile = new File(userDataFolder.fullName + "/latex_renderer_favorites.json");
            var folders = [];
            if (configFile.exists) {
                try {
                    configFile.open('r');
                    var content = configFile.read();
                    configFile.close();
                    folders = JSON.parse(content);
                } catch (e) {
                    // Silently fail and reset
                    folders = [];
                    saveFavoriteFolders();
                }
            } else {
                folders.push({ name: "Default Folder", path: userHome });
            }
            return folders;
        }

        function saveFavoriteFolders() {
            var userDataFolder = Folder.userData;
            if (!userDataFolder || !userDataFolder.exists) {
                userDataFolder = Folder.myDocuments;
            }
            var configFile = new File(userDataFolder.fullName + "/latex_renderer_favorites.json");
            try {
                configFile.open('w');
                configFile.write(JSON.stringify(favoriteFolders));
                configFile.close();
            } catch (e) {
                // Silently fail
            }
        }

        function addFavoriteFolder(path) {
            path = String(path);
            for (var i = 0; i < favoriteFolders.length; i++) {
                if (favoriteFolders[i].path === path) {
                    showStatus("Folder already in favorites.", "error");
                    return;
                }
            }
            var folderName = prompt("Enter a name for the favorite folder:", "New Favorite Folder");
            if (folderName) {
                favoriteFolders.push({ name: folderName, path: path });
                saveFavoriteFolders();
            } else {
                showStatus("Invalid name. Folder not added.", "error");
            }
        }

        // --- Funções de limpeza e renderização (mantidas) ---
        function cleanLatexCode(code) {
            if (typeof code !== "string") {
                throw new Error("Provided LaTeX code is not a valid string.");
            }
            code = code.replace(/\s+/g, " ");
            code = code.replace(/^\s+|\s+$/g, "");
            // Alteração na função de escape para preservar \& já existentes
            function escapeSpecialChars(str) {
                // Substitui temporariamente \& para não duplicar a escape
                str = str.replace(/\\&/g, "__AMP__");
                var specialChars = {
                    'á': '{\\\'a}', 'à': '{\\`a}', 'ã': '{\\~a}', 'â': '{\\^a}',
                    'é': '{\\\'e}', 'ê': '{\\^e}', 'í': '{\\\'i}', 'ó': '{\\\'o}',
                    'õ': '{\\~o}', 'ô': '{\\^o}', 'ú': '{\\\'u}', 'ü': '{\\\\"u}',
                    'ç': '{\\c{c}}', 'Á': '{\\\'A}', 'À': '{\\`A}', 'Ã': '{\\~A}',
                    'Â': '{\\^A}', 'É': '{\\\'E}', 'Ê': '{\\^E}', 'Í': '{\\\'I}',
                    'Ó': '{\\\'O}', 'Õ': '{\\~O}', 'Ô': '{\\^O}', 'Ú': '{\\\'U}',
                    'Ü': '{\\\\"U}', 'Ç': '{\\c{C}}', '$': '\\$', 'º': '\\textsuperscript{o}',
                    '&': '\\&'
                };
                str = str.replace(/[áàãâéêíóõôúüçÁÀÃÂÉÊÍÓÕÔÚÜÇ$º&]/g, function(match) {
                    return specialChars[match] || match;
                });
                // Restaura os \& originais
                str = str.replace(/__AMP__/g, "\\&");
                return str;
            }
            code = escapeSpecialChars(code);
            var symbolReplacements = {
                // Moedas
                '€': '\\euro', '£': '\\pounds', '¥': '\\yen',
                // Matemática Básica e Símbolos
                '≅': '\\approx', '≠': '\\neq', '≤': '\\leq', '≥': '\\geq',
                '×': '\\times', '÷': '\\div', '→': '\\rightarrow',
                '←': '\\leftarrow', '↔': '\\leftrightarrow', '∞': '\\infty',
                '±': '\\pm', '∓': '\\mp', '∈': '\\in', '∉': '\\notin',
                '⊂': '\\subset', '⊆': '\\subseteq', '∪': '\\cup', '∩': '\\cap',
                '∅': '\\emptyset', '°': '^{\\circ}', '√': '\\sqrt',
                // Letras Gregas
                'α': '\\alpha', 'β': '\\beta', 'γ': '\\gamma', 'δ': '\\delta',
                'ε': '\\epsilon', 'ζ': '\\zeta', 'η': '\\eta', 'θ': '\\theta',
                'ι': '\\iota', 'κ': '\\kappa', 'λ': '\\lambda', 'μ': '\\mu',
                'ν': '\\nu', 'ξ': '\\xi', 'ο': '\\omicron', 'π': '\\pi',
                'ρ': '\\rho', 'σ': '\\sigma', 'τ': '\\tau', 'υ': '\\upsilon',
                'φ': '\\phi', 'χ': '\\chi', 'ψ': '\\psi', 'ω': '\\omega',
                'Γ': '\\Gamma', 'Δ': '\\Delta', 'Θ': '\\Theta', 'Λ': '\\Lambda',
                'Ξ': '\\Xi', 'Π': '\\Pi', 'Σ': '\\Sigma', 'Υ': '\\Upsilon',
                'Φ': '\\Phi', 'Ψ': '\\Psi', 'Ω': '\\Omega',
                // Outros símbolos úteis
                '∫': '\\int', '∑': '\\sum', '∏': '\\prod', '∂': '\\partial'
            };
            for (var symbol in symbolReplacements) {
                code = code.replace(new RegExp(symbol, 'g'), symbolReplacements[symbol]);
            }

            // Verifica se o código já está em um ambiente matemático
            var mathEnvRegex = /^\s*(\$|\\\(|\\\[|\\begin\{)/;
            if (!mathEnvRegex.test(code)) {
                code = "$ " + code + " $";
            }

            return code;
        }

        function renderLatexToImage(latexCode, options, showStatus) {
            latexCode = cleanLatexCode(latexCode);
            var baseUrl = "https://latex.codecogs.com/png.download?";
            var params = [];
            params.push("\\dpi{" + options.dpi + "}");
            params.push("\\bg{transparent}");
            params.push("\\large");
            params.push(latexCode);
            var fullLatex = params.join(" ");
            var apiUrl = baseUrl + encodeURIComponent(fullLatex)
                .replace(/'/g, "%27")
                .replace(/\(/g, "%28")
                .replace(/\)/g, "%29")
                .replace(/\*/g, "%2A")
                .replace(/!/g, "%21")
                .replace(/~/g, "%7E")
                .replace(/&/g, "%26");
            $.writeln("API URL: " + apiUrl);
            try {
                var outputFolder = new Folder(options.outputFolder);
                if (!outputFolder.exists) {
                    outputFolder.create();
                }
                var timestamp = new Date().getTime();
                var tempFile = new File(outputFolder.fullName + "/" + options.formulaName + "_" + timestamp + ".png");
                var curlPath = getCurlPath();
                var downloadCommand = curlPath + " -L -k --fail --max-time 60 -o \"" + tempFile.fsName + "\" \"" + apiUrl + "\"";
                var result = system.callSystem(downloadCommand);
                if (tempFile.exists && tempFile.length > 0) {
                    return tempFile;
                } else {
                    throw new Error("Failed to download or create the PNG file.");
                }
            } catch (e) {
                showStatus("Error downloading image: " + e.toString(), "error");
                return null;
            }
        }

        function importImageToComp(imageFile, formulaName, showStatus) {
            var comp = app.project.activeItem;
            if (!(comp instanceof CompItem)) {
                throw new Error("No active composition. Open or create one first.");
            }
            try {
                var importedFile = app.project.importFile(new ImportOptions(imageFile));
                var layer = comp.layers.add(importedFile);
                layer.position.setValue([comp.width / 2, comp.height / 2]);
                layer.property("Scale").setValue([110, 110]);
                layer.motionBlur = true;
                var fillEffect = layer.Effects.addProperty("ADBE Fill");
                fillEffect.property("Color").setValue([0.11, 0.11, 0.11]);
                var nullLayer = findNullLayer(comp);
                if (nullLayer) {
                    layer.parent = nullLayer;
                }
                return layer;
            } catch (e) {
                throw new Error("Error importing image: " + e.toString());
            }
        }

        function findNullLayer(comp) {
            for (var i = 1; i <= comp.numLayers; i++) {
                var currentLayer = comp.layer(i);
                if (currentLayer.nullLayer && (currentLayer.name === "Control" || currentLayer.name === "Null 1")) {
                    return currentLayer;
                }
            }
            return null;
        }

        function renderAndImportSeparateElements(latexCode, options, showStatus, panel) {
            var elements = splitLatexElements(latexCode);
            var outputFolder = new Folder(options.outputFolder);
            if (!outputFolder.exists) {
                outputFolder.create();
            }
            for (var i = 0; i < elements.length; i++) {
                var elementCode = elements[i];
                var elementName = options.formulaName + "_element_" + (i + 1);
                showStatus("Status: Rendering element " + (i + 1) + " of " + elements.length, "info");
                var elementOptions = { dpi: options.dpi, outputFolder: options.outputFolder, formulaName: elementName };
                var imageFile = renderLatexToImage(cleanLatexCodeForSplit(elementCode), elementOptions, showStatus);
                if (imageFile && imageFile.exists && imageFile.length > 0) {
                    importImageToComp(imageFile, elementName, showStatus);
                } else {
                    throw new Error("Error generating image for element: " + elementCode);
                }
            }
        }

        function cleanLatexCodeForSplit(code) {
            code = cleanLatexCode(code);
            code = code.replace(/\\begin\{align\*?\}/g, "");
            code = code.replace(/\\end\{align\*?\}/g, "");
            code = code.replace(/\\begin\{gather\*?\}/g, "");
            code = code.replace(/\\end\{gather\*?\}/g, "");
            return code;
        }

        function splitLatexElements(latexCode) {
            var elements = latexCode.split(/SPLIT/i);
            var cleanedElements = [];
            for (var i = 0; i < elements.length; i++) {
                var elem = elements[i].replace(/^\s+|\s+$/g, '');
                if (elem !== '') {
                    cleanedElements.push(elem);
                }
            }
            return cleanedElements;
        }

        function updatePreview() {
            var latexCode = latexInput.text;
            if (myTrim(latexCode) === "") {
                previewImage.image = undefined;
                return;
            }

            var tempFolder = new Folder(Folder.temp.fullName + "/LatexRendererPreview");
            if (!tempFolder.exists) {
                tempFolder.create();
            }

            try {
                var previewOptions = {
                    dpi: "100", // DPI baixo para preview rápido
                    outputFolder: tempFolder.fullName,
                    formulaName: "preview"
                };

                // Reutiliza a função de renderização, mas com opções de preview
                var previewFile = renderLatexToImage(latexCode, previewOptions, function(msg, type){
                    if(type === 'error') {
                        // Se a renderização falhar (ex: erro de sintaxe), limpa a imagem.
                        // Futuramente, um ícone de "erro" poderia ser carregado aqui.
                        previewImage.image = undefined;
                    }
                });

                if (previewFile && previewFile.exists) {
                    previewImage.image = new File(previewFile.fsName);
                } else {
                    previewImage.image = undefined;
                }
            } catch (e) {
                previewImage.image = undefined; // Limpa em caso de erro
            }
        }

        function processBatchFile() {
            if (!folderPath.text) {
                showStatus("Error: Select a destination folder first.", "error");
                return;
            }

            var txtFile = File.openDialog("Select a .txt file with LaTeX equations", "*.txt");
            if (!txtFile || !txtFile.exists) {
                showStatus("Status: Batch process cancelled.", "info");
                return;
            }

            txtFile.open('r');
            var lines = [];
            while (!txtFile.eof) {
                var line = txtFile.readln();
                if (myTrim(line) !== "") {
                    lines.push(line);
                }
            }
            txtFile.close();

            if (lines.length === 0) {
                showStatus("Error: The selected file is empty or contains no valid lines.", "error");
                return;
            }

            try {
                app.beginUndoGroup("Batch LaTeX Import");
                var dpiOptions = { 0: "300", 1: "600", 2: "1200" };
                var selectedDPI = dpiOptions[sizeDropdown.selection.index];

                for (var i = 0; i < lines.length; i++) {
                    var latexCode = lines[i];
                    var formulaBaseName = formulaName.text || "formula";
                    var elementName = formulaBaseName + "_" + (i + 1);

                    showStatus("Status: Processing line " + (i + 1) + " of " + lines.length + "...", "info");

                    var options = {
                        dpi: selectedDPI,
                        outputFolder: folderPath.text,
                        formulaName: elementName
                    };

                    var imageFile = renderLatexToImage(latexCode, options, showStatus);
                    if (imageFile && imageFile.exists && imageFile.length > 0) {
                        importImageToComp(imageFile, elementName, showStatus);
                    } else {
                        throw new Error("Failed to generate image for: " + latexCode);
                    }
                }
                showStatus("Status: Batch processing completed!", "success");
            } catch (e) {
                showStatus("Error during batch processing: " + e.toString(), "error");
            } finally {
                app.endUndoGroup();
            }
        }
    }

    var latexPanel = createLatexPanel(thisObj);
})(this);
