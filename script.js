"use strict";

/* =========================================================
   FJ DEBUGGER
   APPLICATION STATE
========================================================= */

const state = {
    language: "python",
    fileName: "Untitled source",
    diagnostics: [],
    analyzed: false
};


/* =========================================================
   DOM
========================================================= */

const editor = document.getElementById("codeEditor");
const lineNumbers = document.getElementById("lineNumbers");

const languageSelect = document.getElementById("languageSelect");

const analyzeBtn = document.getElementById("analyzeBtn");
const uploadBtn = document.getElementById("uploadBtn");
const sampleBtn = document.getElementById("sampleBtn");

const clearBtn = document.getElementById("clearBtn");
const copyBtn = document.getElementById("copyBtn");
const reportBtn = document.getElementById("reportBtn");

const fileInput = document.getElementById("fileInput");

const diagnosticsBox = document.getElementById("diagnostics");

const statusText = document.getElementById("statusText");

const fileName = document.getElementById("fileName");

const lineCount = document.getElementById("lineCount");
const charCount = document.getElementById("charCount");

const errorCount = document.getElementById("errorCount");
const warningCount = document.getElementById("warningCount");
const insightCount = document.getElementById("insightCount");

const totalLines = document.getElementById("totalLines");

const toast = document.getElementById("toast");


/* =========================================================
   UTILITIES
========================================================= */

function escapeHTML(value) {

    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}


function showToast(message) {

    toast.textContent = message;

    toast.classList.add("show");

    clearTimeout(showToast.timer);

    showToast.timer = setTimeout(() => {
        toast.classList.remove("show");
    }, 2200);
}


function lineOf(code, index) {

    return code.slice(0, index).split("\n").length;
}


function columnOf(code, index) {

    const lastNewLine = code.lastIndexOf("\n", index - 1);

    return index - lastNewLine;
}


/* =========================================================
   EDITOR
========================================================= */

function updateEditor() {

    const code = editor.value;

    const lines = code.length
        ? code.split("\n").length
        : 0;

    lineCount.textContent = `${lines} lines`;

    charCount.textContent = `${code.length} chars`;

    totalLines.textContent = lines;

    let output = "";

    for (let i = 1; i <= Math.max(lines, 1); i++) {

        output += i;

        if (i < Math.max(lines, 1)) {
            output += "\n";
        }
    }

    lineNumbers.textContent = output;
}


editor.addEventListener("input", () => {

    state.analyzed = false;

    updateEditor();

    statusText.textContent =
        "READY — LOCAL ANALYSIS";
});


editor.addEventListener("scroll", () => {

    lineNumbers.scrollTop = editor.scrollTop;
});


/* TAB SUPPORT */

editor.addEventListener("keydown", event => {

    if (event.key === "Tab") {

        event.preventDefault();

        const start = editor.selectionStart;
        const end = editor.selectionEnd;

        editor.value =
            editor.value.substring(0, start) +
            "    " +
            editor.value.substring(end);

        editor.selectionStart =
            editor.selectionEnd =
            start + 4;

        updateEditor();
    }


    if (event.ctrlKey && event.key === "Enter") {

        event.preventDefault();

        analyzeCode();
    }
});


/* =========================================================
   DIAGNOSTIC CREATOR
========================================================= */

function diagnostic(
    type,
    severity,
    title,
    line,
    column,
    why,
    impact,
    fix,
    learn
) {

    return {
        type,
        severity,
        title,
        line,
        column,
        why,
        impact,
        fix,
        learn
    };
}


/* =========================================================
   PYTHON ANALYZER
========================================================= */

function analyzePython(code) {

    const results = [];

    const lines = code.split("\n");

    const defined = new Set([
        "True",
        "False",
        "None",
        "print",
        "len",
        "range",
        "str",
        "int",
        "float",
        "list",
        "dict",
        "set",
        "tuple",
        "sum",
        "min",
        "max",
        "abs",
        "input",
        "open",
        "enumerate",
        "zip",
        "super",
        "self",
        "__name__"
    ]);


    /* Syntax: unmatched brackets */

    const stack = [];

    const pairs = {
        ")": "(",
        "]": "[",
        "}": "{"
    };

    const opening = new Set(["(", "[", "{"]);


    lines.forEach((line, index) => {

        for (let i = 0; i < line.length; i++) {

            const char = line[i];

            if (opening.has(char)) {
                stack.push({
                    char,
                    line: index + 1,
                    column: i + 1
                });
            }

            else if (pairs[char]) {

                const last = stack.pop();

                if (!last || last.char !== pairs[char]) {

                    results.push(
                        diagnostic(
                            "error",
                            "SYNTAX ERROR",
                            "Unmatched closing bracket",
                            index + 1,
                            i + 1,
                            `The closing ${char} does not have a matching opening bracket.`,
                            "Python's parser may stop at this point and the program will not start.",
                            `Check the bracket pair around line ${index + 1}.`,
                            "Opening and closing delimiters must form matching pairs."
                        )
                    );

                    return;
                }
            }
        }
    });


    if (stack.length) {

        const item = stack[stack.length - 1];

        results.push(
            diagnostic(
                "error",
                "SYNTAX ERROR",
                `Unclosed ${item.char} bracket`,
                item.line,
                item.column,
                `The opening ${item.char} was not closed.`,
                "Python may report a syntax error before executing the program.",
                "Add the appropriate closing bracket.",
                "Every opening bracket needs a matching closing delimiter."
            )
        );
    }


    /* Indentation */

    lines.forEach((line, index) => {

        if (!line.trim()) return;

        const spaces =
            line.match(/^ */)[0].length;

        if (spaces % 4 !== 0) {

            results.push(
                diagnostic(
                    "warning",
                    "INDENTATION",
                    "Suspicious indentation",
                    index + 1,
                    1,
                    "The indentation level is not a multiple of four spaces.",
                    "Inconsistent indentation can make Python blocks confusing and may cause indentation errors.",
                    "Use a consistent indentation level, normally four spaces.",
                    "Python uses indentation to define code blocks."
                )
            );
        }
    });


    /* Missing colon after common block statements */

    lines.forEach((line, index) => {

        const trimmed = line.trim();

        if (
            /^(if|elif|else|for|while|def|class|try|except|finally|with)\b/
                .test(trimmed) &&
            !trimmed.endsWith(":") &&
            !trimmed.startsWith("#")
        ) {

            results.push(
                diagnostic(
                    "error",
                    "SYNTAX ERROR",
                    "Possible missing colon",
                    index + 1,
                    Math.max(1, line.length),
                    "This Python block statement appears to be missing its ending colon.",
                    "Python cannot correctly parse the following indented block.",
                    "Add : at the end of the statement.",
                    "Python block statements such as if, for, while and def end with a colon."
                )
            );
        }
    });


    /* Zero division */

    lines.forEach((line, index) => {

        if (
            /\/\s*0(\D|$)/.test(line) ||
            /%\s*0(\D|$)/.test(line)
        ) {

            results.push(
                diagnostic(
                    "error",
                    "RUNTIME RISK",
                    "Division by zero",
                    index + 1,
                    1,
                    "The expression attempts to divide or calculate a remainder using zero.",
                    "Execution can stop with ZeroDivisionError.",
                    "Ensure the denominator cannot be zero before performing the operation.",
                    "Division by zero is a runtime error rather than a syntax error."
                )
            );
        }
    });


    /* Undefined variable heuristic */

    const assignments = /\b([A-Za-z_][A-Za-z0-9_]*)\s*=/g;

    lines.forEach(line => {

        let match;

        while ((match = assignments.exec(line)) !== null) {
            defined.add(match[1]);
        }
    });


    const keywords = new Set([
        "and",
        "as",
        "assert",
        "async",
        "await",
        "break",
        "case",
        "continue",
        "del",
        "elif",
        "else",
        "except",
        "finally",
        "for",
        "from",
        "global",
        "if",
        "import",
        "in",
        "is",
        "lambda",
        "match",
        "nonlocal",
        "not",
        "or",
        "pass",
        "raise",
        "return",
        "try",
        "while",
        "with",
        "yield",
        "def",
        "class"
    ]);


    lines.forEach((line, index) => {

        const clean = line.replace(
            /(["'])(?:\\.|(?!\1).)*\1/g,
            ""
        );

        const words =
            clean.match(/\b[A-Za-z_][A-Za-z0-9_]*\b/g) || [];

        words.forEach(word => {

            const pos = clean.indexOf(word);

            if (
                keywords.has(word) ||
                defined.has(word) ||
                word.startsWith("__")
            ) {
                return;
            }


            /* Don't treat imports/functions as undefined */

            if (
                new RegExp(`\\b(def|class|import|from)\\s+${word}\\b`)
                    .test(clean)
            ) {
                defined.add(word);
                return;
            }


            /* Ignore attribute names */

            if (
                pos > 0 &&
                clean[pos - 1] === "."
            ) {
                return;
            }


            /* Common built-in method/function words */

            if (
                [
                    "append",
                    "lower",
                    "upper",
                    "split",
                    "join",
                    "format",
                    "strip",
                    "remove",
                    "sort"
                ].includes(word)
            ) {
                return;
            }


            /* Detect likely typo only when used after print/return/operators */

            if (
                /\b(print|return)\s+.*\b/.test(clean) ||
                /[+\-*/=]\s*[A-Za-z_]/.test(clean)
            ) {

                if (
                    !defined.has(word) &&
                    !/^\d+$/.test(word)
                ) {

                    results.push(
                        diagnostic(
                            "warning",
                            "NAME CHECK",
                            `Possible undefined variable "${word}"`,
                            index + 1,
                            pos + 1,
                            `Python may not find a definition for ${word} in the visible source.`,
                            "If the variable is actually undefined when this line runs, execution will stop with NameError.",
                            `Check whether "${word}" should be defined earlier or whether it is a typo.`,
                            "Variables must refer to a name that exists in the current scope."
                        )
                    );
                }
            }

        });
    });


    /* Common typo */

    const typoMap = {
        "mesage": "message",
        "pritn": "print",
        "lenght": "length",
        "retrun": "return",
        "funtion": "function",
        "improt": "import"
    };


    Object.keys(typoMap).forEach(wrong => {

        const index = code.indexOf(wrong);

        if (index !== -1) {

            const line = lineOf(code, index);

            results.push(
                diagnostic(
                    "warning",
                    "POSSIBLE TYPO",
                    `Possible typo: "${wrong}"`,
                    line,
                    columnOf(code, index),
                    `"${wrong}" resembles "${typoMap[wrong]}".`,
                    "The misspelled name may cause a NameError or unexpected behavior.",
                    `Consider replacing "${wrong}" with "${typoMap[wrong]}".`,
                    "Small spelling mistakes in identifiers are a common source of bugs."
                )
            );
        }
    });


    return removeDuplicates(results);
}


/* =========================================================
   JAVASCRIPT / TYPESCRIPT
========================================================= */

function analyzeJavaScript(code, language) {

    const results = [];

    const lines = code.split("\n");


    /* Brackets */

    const stack = [];

    const pairs = {
        ")": "(",
        "]": "[",
        "}": "{"
    };

    const opens = new Set(["(", "[", "{"]);

    for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {

        const line = lines[lineIndex];

        for (let i = 0; i < line.length; i++) {

            const c = line[i];

            if (opens.has(c)) {

                stack.push({
                    c,
                    line: lineIndex + 1,
                    column: i + 1
                });
            }

            else if (pairs[c]) {

                const last = stack.pop();

                if (!last || last.c !== pairs[c]) {

                    results.push(
                        diagnostic(
                            "error",
                            "SYNTAX ERROR",
                            "Unmatched closing bracket",
                            lineIndex + 1,
                            i + 1,
                            `The ${c} does not match the most recent opening delimiter.`,
                            "The JavaScript/TypeScript parser may fail before execution.",
                            "Check the surrounding brackets and indentation.",
                            "Parentheses, brackets and braces must be correctly paired."
                        )
                    );
                }
            }
        }
    }


    if (stack.length) {

        const item = stack[stack.length - 1];

        results.push(
            diagnostic(
                "error",
                "SYNTAX ERROR",
                `Unclosed ${item.c} bracket`,
                item.line,
                item.column,
                `The opening ${item.c} does not have a visible closing pair.`,
                "The parser may report an unexpected end of input.",
                "Add the matching closing delimiter.",
                "JavaScript uses delimiters to define expressions and blocks."
            )
        );
    }


    /* Strings */

    lines.forEach((line, index) => {

        let single = 0;
        let double = 0;
        let backtick = 0;

        for (let i = 0; i < line.length; i++) {

            if (line[i] === "'" && line[i - 1] !== "\\") {
                single++;
            }

            if (line[i] === '"' && line[i - 1] !== "\\") {
                double++;
            }

            if (line[i] === "`" && line[i - 1] !== "\\") {
                backtick++;
            }
        }

        if (
            single % 2 !== 0 ||
            double % 2 !== 0 ||
            backtick % 2 !== 0
        ) {

            results.push(
                diagnostic(
                    "error",
                    "SYNTAX ERROR",
                    "Possibly unterminated string",
                    index + 1,
                    1,
                    "A string delimiter appears to be missing its closing pair.",
                    "The parser may treat following code as part of the string.",
                    "Check the quotation marks on this line.",
                    "Strings must have matching opening and closing delimiters."
                )
            );
        }
    });


    /* Undefined obvious variables */

    const declared = new Set();

    const declarationRegex =
        /\b(?:let|const|var|function|class)\s+([A-Za-z_$][\w$]*)/g;

    let match;

    while ((match = declarationRegex.exec(code)) !== null) {
        declared.add(match[1]);
    }


    const common = new Set([
        "console",
        "window",
        "document",
        "Math",
        "JSON",
        "Array",
        "Object",
        "String",
        "Number",
        "Boolean",
        "Date",
        "Promise",
        "setTimeout",
        "setInterval",
        "undefined",
        "null",
        "true",
        "false"
    ]);


    lines.forEach((line, index) => {

        const clean =
            line.replace(/(["'`])(?:\\.|(?!\1).)*\1/g, "");

        const words =
            clean.match(/\b[A-Za-z_$][\w$]*\b/g) || [];

        words.forEach(word => {

            const position = clean.indexOf(word);

            if (
                common.has(word) ||
                declared.has(word) ||
                ["function", "return", "if", "else", "for", "while",
                 "new", "class", "const", "let", "var", "typeof",
                 "this", "async", "await", "import", "from", "export"]
                    .includes(word)
            ) {
                return;
            }


            if (
                position > 0 &&
                clean[position - 1] === "."
            ) {
                return;
            }


            if (
                /\b(console\.log|return)\b/.test(clean) &&
                /^[A-Za-z_$][\w$]*$/.test(word) &&
                !declared.has(word)
            ) {

                results.push(
                    diagnostic(
                        "warning",
                        "NAME CHECK",
                        `Possible undefined variable "${word}"`,
                        index + 1,
                        position + 1,
                        `No visible declaration for "${word}" was found in this lightweight static analysis.`,
                        "If the variable does not exist at runtime, JavaScript will throw a ReferenceError.",
                        `Check whether "${word}" is misspelled or needs to be declared.`,
                        "Variables should be declared in an appropriate scope before use."
                    )
                );
            }
        });
    });


    /* JS common typo */

    const typoMap = {
        "mesage": "message",
        "consle": "console",
        "funtion": "function",
        "lenght": "length",
        "retrun": "return"
    };


    Object.entries(typoMap).forEach(([wrong, correct]) => {

        const index = code.indexOf(wrong);

        if (index !== -1) {

            results.push(
                diagnostic(
                    "warning",
                    "POSSIBLE TYPO",
                    `Possible typo: "${wrong}"`,
                    lineOf(code, index),
                    columnOf(code, index),
                    `"${wrong}" looks similar to "${correct}".`,
                    "A typo in an identifier can produce a ReferenceError or incorrect behavior.",
                    `Consider changing "${wrong}" to "${correct}".`,
                    "Identifier spelling matters because JavaScript treats differently spelled names as different variables."
                )
            );
        }
    });


    return removeDuplicates(results);
}


/* =========================================================
   HTML ANALYZER
========================================================= */

function analyzeHTML(code) {

    const results = [];

    const openTags = [];

    const tagRegex =
        /<\/?([A-Za-z][\w-]*)(?:\s[^>]*)?>/g;

    let match;

    const voidTags = new Set([
        "area",
        "base",
        "br",
        "col",
        "embed",
        "hr",
        "img",
        "input",
        "link",
        "meta",
        "param",
        "source",
        "track",
        "wbr"
    ]);


    while ((match = tagRegex.exec(code)) !== null) {

        const full = match[0];

        const tag = match[1].toLowerCase();

        const line = lineOf(code, match.index);


        if (full.startsWith("</")) {

            const last = openTags.pop();

            if (last && last.tag !== tag) {

                results.push(
                    diagnostic(
                        "error",
                        "HTML STRUCTURE",
                        `Mismatched closing tag </${tag}>`,
                        line,
                        1,
                        `The most recent open tag was <${last.tag}>.`,
                        "Browsers may repair invalid markup unpredictably, which can break layout or scripting assumptions.",
                        `Check whether </${tag}> should close <${last.tag}>.`,
                        "HTML elements should be nested and closed in the correct order."
                    )
                );
            }

        } else if (
            !full.endsWith("/>") &&
            !voidTags.has(tag)
        ) {

            openTags.push({
                tag,
                line
            });
        }
    }


    openTags.forEach(item => {

        results.push(
            diagnostic(
                "warning",
                "HTML STRUCTURE",
                `Possibly unclosed <${item.tag}>`,
                item.line,
                1,
                `An opening <${item.tag}> does not have a visible closing tag.`,
                "The browser may automatically repair the document, but the resulting DOM may not match your intention.",
                `Add </${item.tag}> where appropriate.`,
                "Proper HTML nesting creates a predictable document structure."
            )
        );
    });


    /* Duplicate IDs */

    const ids = new Map();

    const idRegex =
        /\bid\s*=\s*["']([^"']+)["']/gi;

    while ((match = idRegex.exec(code)) !== null) {

        const id = match[1];

        const line = lineOf(code, match.index);

        if (ids.has(id)) {

            results.push(
                diagnostic(
                    "warning",
                    "ACCESSIBILITY / DOM",
                    `Duplicate id "${id}"`,
                    line,
                    1,
                    `The id "${id}" appears more than once.`,
                    "JavaScript selectors and accessibility relationships may target the wrong element.",
                    "Give each element a unique id or use a class when repetition is intended.",
                    "HTML ids are intended to uniquely identify an element."
                )
            );

        } else {
            ids.set(id, line);
        }
    }


    /* Image alt */

    const imgRegex = /<img\b([^>]*)>/gi;

    while ((match = imgRegex.exec(code)) !== null) {

        const attributes = match[1];

        if (!/\balt\s*=/i.test(attributes)) {

            results.push(
                diagnostic(
                    "warning",
                    "ACCESSIBILITY",
                    "Image is missing alt text",
                    lineOf(code, match.index),
                    1,
                    "The image does not provide an alt attribute.",
                    "Screen-reader users may not understand the purpose or content of the image.",
                    'Add an appropriate alt attribute, for example: alt="Profile photo".',
                    "Alternative text helps communicate meaningful images to users who cannot see them."
                )
            );
        }
    }


    return removeDuplicates(results);
}


/* =========================================================
   CSS ANALYZER
========================================================= */

function analyzeCSS(code) {

    const results = [];

    let depth = 0;

    const lines = code.split("\n");

    const knownProperties = new Set([
        "color",
        "background",
        "background-color",
        "font-size",
        "font-family",
        "font-weight",
        "margin",
        "padding",
        "width",
        "height",
        "display",
        "position",
        "top",
        "right",
        "bottom",
        "left",
        "border",
        "border-radius",
        "box-shadow",
        "opacity",
        "overflow",
        "grid",
        "grid-template-columns",
        "gap",
        "flex",
        "flex-direction",
        "justify-content",
        "align-items",
        "text-align",
        "line-height",
        "letter-spacing",
        "transform",
        "transition",
        "animation",
        "z-index",
        "cursor",
        "max-width",
        "min-width",
        "max-height",
        "min-height"
    ]);


    lines.forEach((line, index) => {

        const opens =
            (line.match(/{/g) || []).length;

        const closes =
            (line.match(/}/g) || []).length;

        depth += opens - closes;


        if (depth < 0) {

            results.push(
                diagnostic(
                    "error",
                    "CSS SYNTAX",
                    "Unexpected closing brace",
                    index + 1,
                    1,
                    "A closing brace appears without a matching opening brace.",
                    "The browser may ignore part of the stylesheet.",
                    "Check the braces around this rule.",
                    "CSS rules are enclosed inside matching curly braces."
                )
            );

            depth = 0;
        }


        const propertyMatch =
            line.match(/^\s*([a-zA-Z-]+)\s*:/);

        if (propertyMatch) {

            const property =
                propertyMatch[1].toLowerCase();

            if (!knownProperties.has(property)) {

                results.push(
                    diagnostic(
                        "warning",
                        "CSS PROPERTY",
                        `Possibly unknown property "${property}"`,
                        index + 1,
                        1,
                        `"${property}" is not recognized by the lightweight property dictionary used by FJ Debugger.`,
                        "The browser may ignore the declaration, leaving the intended style unapplied.",
                        "Check the spelling and compare it with the intended CSS property.",
                        "CSS property names must match recognized CSS syntax."
                    )
                );
            }
        }
    });


    if (depth > 0) {

        results.push(
            diagnostic(
                "error",
                "CSS SYNTAX",
                "Missing closing brace",
                lines.length,
                1,
                "The stylesheet contains more opening braces than closing braces.",
                "Everything after the missing brace may be interpreted as part of the wrong rule.",
                "Find the unmatched { and add its corresponding }.",
                "CSS blocks must have balanced curly braces."
            )
        );
    }


    return removeDuplicates(results);
}


/* =========================================================
   GENERIC ANALYZER
========================================================= */

function analyzeGeneric(code, language) {

    const results = [];

    const lines = code.split("\n");

    let braceDepth = 0;

    lines.forEach((line, index) => {

        braceDepth +=
            (line.match(/{/g) || []).length;

        braceDepth -=
            (line.match(/}/g) || []).length;

        if (braceDepth < 0) {

            results.push(
                diagnostic(
                    "error",
                    "STRUCTURE",
                    "Unexpected closing brace",
                    index + 1,
                    1,
                    "The source contains a closing brace without a matching opening brace.",
                    "The compiler may stop parsing the file.",
                    "Check the surrounding block structure.",
                    "Most C-style languages use braces to define blocks."
                )
            );

            braceDepth = 0;
        }
    });


    if (braceDepth > 0) {

        results.push(
            diagnostic(
                "error",
                "STRUCTURE",
                "Missing closing brace",
                lines.length,
                1,
                "There are more opening braces than closing braces.",
                "Compilation can fail because a code block remains open.",
                "Find the unmatched opening brace and close it.",
                "Balanced block delimiters are fundamental to C-style syntax."
            )
        );
    }


    results.push(
        diagnostic(
            "insight",
            "LIMITED ANALYSIS",
            `${language} uses limited static analysis`,
            1,
            1,
            "This browser-only version does not run a compiler or runtime for this language.",
            "Some semantic, type-system and runtime problems may remain undetected.",
            "Use the diagnostic results as guidance rather than as a complete compiler report.",
            "Static analysis can identify source patterns without executing the program."
        )
    );


    return results;
}


/* =========================================================
   REMOVE DUPLICATES
========================================================= */

function removeDuplicates(results) {

    const seen = new Set();

    return results.filter(item => {

        const key =
            `${item.type}|${item.title}|${item.line}`;

        if (seen.has(key)) {
            return false;
        }

        seen.add(key);

        return true;
    });
}


/* =========================================================
   MAIN ANALYZER
========================================================= */

function runAnalyzer(code, language) {

    switch (language) {

        case "python":
            return analyzePython(code);

        case "javascript":
            return analyzeJavaScript(code, language);

        case "typescript":
            return analyzeJavaScript(code, language);

        case "html":
            return analyzeHTML(code);

        case "css":
            return analyzeCSS(code);

        default:
            return analyzeGeneric(
                code,
                languageSelect.options[
                    languageSelect.selectedIndex
                ].text
            );
    }
}


/* =========================================================
   RENDER DIAGNOSTICS
========================================================= */

function renderDiagnostics(results) {

    state.diagnostics = results;

    if (!results.length) {

        diagnosticsBox.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">✓</div>
                <h3>No obvious issues detected</h3>
                <p>
                    The current static checks did not find
                    any high-confidence problems.
                </p>
            </div>
        `;

    } else {

        diagnosticsBox.innerHTML =
            results.map(item => `

                <article class="diagnostic ${escapeHTML(item.type)}">

                    <div class="diag-top">

                        <span class="severity">
                            ${escapeHTML(item.severity)}
                        </span>

                        <span class="location">
                            Line ${escapeHTML(item.line)}
                            ·
                            Column ${escapeHTML(item.column)}
                        </span>

                    </div>

                    <h3>
                        ${escapeHTML(item.title)}
                    </h3>


                    <div class="diag-section">

                        <label>
                            WHY DID THIS HAPPEN?
                        </label>

                        <p>
                            ${escapeHTML(item.why)}
                        </p>

                    </div>


                    <div class="diag-section">

                        <label>
                            POSSIBLE IMPACT
                        </label>

                        <p>
                            ${escapeHTML(item.impact)}
                        </p>

                    </div>


                    <div class="diag-section">

                        <label>
                            SUGGESTED FIX
                        </label>

                        <p>
                            ${escapeHTML(item.fix)}
                        </p>

                    </div>


                    <div class="diag-section">

                        <label>
                            LEARN
                        </label>

                        <p>
                            ${escapeHTML(item.learn)}
                        </p>

                    </div>

                </article>

            `).join("");
    }


    errorCount.textContent =
        results.filter(x => x.type === "error").length;

    warningCount.textContent =
        results.filter(x => x.type === "warning").length;

    insightCount.textContent =
        results.filter(x => x.type === "insight").length;
}


/* =========================================================
   ANALYZE
========================================================= */

function analyzeCode() {

    const code = editor.value;

    if (!code.trim()) {

        showToast("Paste or upload code first.");

        return;
    }


    const start = performance.now();

    analyzeBtn.disabled = true;

    analyzeBtn.textContent = "ANALYZING...";

    statusText.textContent =
        "ANALYZING — LOCAL ENGINE";


    setTimeout(() => {

        try {

            const results =
                runAnalyzer(
                    code,
                    languageSelect.value
                );


            const elapsed =
                Math.max(
                    1,
                    Math.round(
                        performance.now() - start
                    )
                );


            renderDiagnostics(results);

            state.analyzed = true;

            statusText.textContent =
                `ANALYZED IN ${elapsed} MS`;

            analyzeBtn.disabled = false;

            analyzeBtn.textContent =
                "Analyze ↗";

            showToast(
                `${results.length} diagnostic${results.length === 1 ? "" : "s"} found.`
            );


            diagnosticsBox.scrollTop = 0;

        } catch (error) {

            console.error(error);

            analyzeBtn.disabled = false;

            analyzeBtn.textContent =
                "Analyze ↗";

            statusText.textContent =
                "ANALYSIS ERROR";

            showToast(
                "Analyzer encountered an unexpected error."
            );
        }

    }, 80);
}


analyzeBtn.addEventListener(
    "click",
    analyzeCode
);


/* =========================================================
   LANGUAGE
========================================================= */

languageSelect.addEventListener(
    "change",
    () => {

        state.language =
            languageSelect.value;

        statusText.textContent =
            `${languageSelect.options[languageSelect.selectedIndex].text.toUpperCase()} — READY`;
    }
);


/* =========================================================
   CLEAR
========================================================= */

clearBtn.addEventListener(
    "click",
    () => {

        editor.value = "";

        state.diagnostics = [];

        state.analyzed = false;

        state.fileName =
            "Untitled source";

        fileName.textContent =
            "Untitled source";

        diagnosticsBox.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">⌁</div>
                <h3>Ready to inspect your code</h3>
                <p>
                    Run ANALYZE to generate diagnostics.
                </p>
            </div>
        `;

        errorCount.textContent = "0";
        warningCount.textContent = "0";
        insightCount.textContent = "0";

        updateEditor();

        statusText.textContent =
            "READY — LOCAL ANALYSIS";

        showToast("Editor cleared.");
    }
);


/* =========================================================
   COPY SOURCE
========================================================= */

copyBtn.addEventListener(
    "click",
    async () => {

        if (!editor.value) {

            showToast("Nothing to copy.");

            return;
        }


        try {

            await navigator.clipboard.writeText(
                editor.value
            );

            showToast(
                "Source code copied."
            );

        } catch {

            showToast(
                "Clipboard unavailable."
            );
        }
    }
);


/* =========================================================
   FILE UPLOAD
========================================================= */

uploadBtn.addEventListener(
    "click",
    () => fileInput.click()
);


fileInput.addEventListener(
    "change",
    event => {

        const file =
            event.target.files[0];

        if (!file) return;

        const MAX_SIZE =
            2 * 1024 * 1024;

        if (file.size > MAX_SIZE) {

            showToast(
                "Maximum file size is 2 MB."
            );

            return;
        }


        const extension =
            file.name
                .split(".")
                .pop()
                .toLowerCase();


        const languageMap = {

            py: "python",
            js: "javascript",
            ts: "typescript",
            html: "html",
            htm: "html",
            css: "css",
            java: "java",
            c: "c",
            cpp: "cpp",
            cc: "cpp",
            cs: "csharp",
            php: "php",
            go: "go",
            rs: "rust",
            rb: "ruby",
            kt: "kotlin",
            swift: "swift"
        };


        if (languageMap[extension]) {

            languageSelect.value =
                languageMap[extension];

            state.language =
                languageMap[extension];
        }


        const reader =
            new FileReader();


        reader.onload = event => {

            editor.value =
                String(event.target.result);

            state.fileName =
                file.name;

            fileName.textContent =
                file.name;

            updateEditor();

            statusText.textContent =
                "FILE LOADED — READY";

            showToast(
                `${file.name} loaded.`
            );
        };


        reader.onerror = () => {

            showToast(
                "Could not read file."
            );
        };


        reader.readAsText(file);

        fileInput.value = "";
    }
);


/* =========================================================
   SAMPLE CODE
========================================================= */

const samples = {

    python:
`def calculate(a, b):
    total = a + b
    return total / count

print(calculate(10, 2))`,

    javascript:
`function greet(name) {
    console.log(mesage);
}

greet("FJ");`,

    typescript:
`function add(a: number, b: number): number {
    return a + b;
}

const result: string = add(10, 20);`,

    html:
`<!DOCTYPE html>
<html>
<head>
    <title>FJ Debugger</title>
</head>
<body>
    <img src="profile.jpg">
    <div id="card"></div>
    <div id="card"></div>
</body>
</html>`,

    css:
`.card {
    colr: red;
    padding: 20px;
}`,

    java:
`public class Main {
    public static void main(String[] args) {
        int total = value;
        System.out.println(total);
    }
}`,

    c:
`#include <stdio.h>

int main() {
    int total = value;
    printf("%d", total);
    return 0;
}`,

    cpp:
`#include <iostream>

int main() {
    std::cout << message;
    return 0;
}`,

    csharp:
`using System;

class Program {
    static void Main() {
        Console.WriteLine(message);
    }
}`,

    php:
`<?php

$name = "FJ";
echo $username;`,

    go:
`package main

import "fmt"

func main() {
    fmt.Println(message)
}`,

    rust:
`fn main() {
    let total: i32 = "hello";
    println!("{}", total);
}`,

    ruby:
`name = "FJ"
puts username`,

    kotlin:
`fun main() {
    val total: Int = "hello"
    println(total)
}`,

    swift:
`let total: Int = "hello"
print(total)`
};


sampleBtn.addEventListener(
    "click",
    () => {

        const language =
            languageSelect.value;

        editor.value =
            samples[language] ||
            samples.python;

        state.fileName =
            `sample.${getExtension(language)}`;

        fileName.textContent =
            state.fileName;

        updateEditor();

        statusText.textContent =
            "SAMPLE LOADED — READY";

        showToast(
            "Buggy sample loaded."
        );


        /* Automatically analyze sample */

        analyzeCode();
    }
);


function getExtension(language) {

    const map = {

        python: "py",
        javascript: "js",
        typescript: "ts",
        html: "html",
        css: "css",
        java: "java",
        c: "c",
        cpp: "cpp",
        csharp: "cs",
        php: "php",
        go: "go",
        rust: "rs",
        ruby: "rb",
        kotlin: "kt",
        swift: "swift"
    };

    return map[language] || "txt";
}


/* =========================================================
   COPY REPORT
========================================================= */

reportBtn.addEventListener(
    "click",
    async () => {

        if (!state.analyzed) {

            showToast(
                "Analyze the code first."
            );

            return;
        }


        const language =
            languageSelect.options[
                languageSelect.selectedIndex
            ].text;


        let report =
`FJ DEBUGGER REPORT
==================

Language: ${language}
File: ${state.fileName}

Errors: ${errorCount.textContent}
Warnings: ${warningCount.textContent}
Insights: ${insightCount.textContent}

`;


        if (!state.diagnostics.length) {

            report +=
                "No obvious issues detected.\n";

        } else {

            state.diagnostics.forEach(
                (item, index) => {

                    report +=
`${index + 1}. ${item.severity}
${item.title}
Line: ${item.line} · Column: ${item.column}

WHY:
${item.why}

IMPACT:
${item.impact}

FIX:
${item.fix}

LEARN:
${item.learn}

----------------------------

`;
                }
            );
        }


        try {

            await navigator.clipboard.writeText(
                report
            );

            showToast(
                "Diagnostic report copied."
            );

        } catch {

            showToast(
                "Clipboard unavailable."
            );
        }
    }
);


/* =========================================================
   INITIALIZE
========================================================= */

updateEditor();

console.log(
    "FJ Debugger initialized successfully."
);

console.log(
    "Source code is analyzed as text and never executed."
);