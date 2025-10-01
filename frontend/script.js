document.addEventListener('DOMContentLoaded', () => {
    // Initialize theme first thing on page load
    applyThemeFromLocalStorage();

    // Check which page is loaded
    if (document.getElementById('extraction-form')) {
        handleExtractionPage();
    } else if (document.getElementById('subject-list')) {
        handleDashboardPage();
    }

    // Add theme toggle listener
    const themeToggle = document.getElementById('theme-toggle');
    if (themeToggle) {
        themeToggle.addEventListener('click', toggleTheme);
    }
});

// --- THEME TOGGLE LOGIC ---
function applyThemeFromLocalStorage() {
    const isDarkMode = localStorage.getItem('theme') === 'dark';
    const sunIcon = document.getElementById('sun-icon');
    const moonIcon = document.getElementById('moon-icon');

    if (isDarkMode) {
        document.documentElement.classList.add('dark');
        document.body.classList.add('dark');
        if (moonIcon) moonIcon.classList.add('hidden');
        if (sunIcon) sunIcon.classList.remove('hidden');
    } else {
        document.documentElement.classList.remove('dark');
        document.body.classList.remove('dark');
        if (sunIcon) sunIcon.classList.add('hidden');
        if (moonIcon) moonIcon.classList.remove('hidden');
    }
}

function toggleTheme() {
    const isDarkMode = document.documentElement.classList.contains('dark');
    if (isDarkMode) {
        document.documentElement.classList.remove('dark');
        document.body.classList.remove('dark');
        localStorage.setItem('theme', 'light');
        document.getElementById('moon-icon').classList.remove('hidden');
        document.getElementById('sun-icon').classList.add('hidden');
    } else {
        document.documentElement.classList.add('dark');
        document.body.classList.add('dark');
        localStorage.setItem('theme', 'dark');
        document.getElementById('moon-icon').classList.add('hidden');
        document.getElementById('sun-icon').classList.remove('hidden');
    }
}


// --- DASHBOARD PAGE LOGIC ---
function handleDashboardPage() {
    const subjectList = document.getElementById('subject-list');
    const noSubjectsMessage = document.getElementById('no-subjects');
    const clearDataBtn = document.getElementById('clear-data-btn');

    clearDataBtn.addEventListener('click', () => {
        if (confirm("Are you sure you want to clear all extracted subject data? This cannot be undone.")) {
            localStorage.removeItem('extractedSubjects');
            location.reload();
        }
    });

    const subjects = JSON.parse(localStorage.getItem('extractedSubjects')) || [];

    if (subjects.length === 0) {
        if (subjectList.children.length > 0) { // Keep example if no data
            noSubjectsMessage.classList.add('hidden');
        }
    } else {
        subjectList.innerHTML = ''; // Clear examples if we have real data
        subjects.forEach(subject => {
            const card = document.createElement('div');
            card.className = "bg-white p-6 rounded-xl shadow-lg hover:shadow-xl transform hover:-translate-y-1 transition-all duration-300";
            card.innerHTML = `
                <h3 class="text-lg font-bold !text-blue-800 ">${subject.name}</h3>
                <p class="text-sm text-gray-500 mt-1 mb-4">Last extracted: ${subject.date}</p>
                <div class="flex justify-between items-center text-sm">
                    <span class="bg-green-100 text-green-800 font-medium px-3 py-1 rounded-full">Completed</span>
                    <a href="#" class="text-blue-600 hover:underline font-semibold">View Details</a>
                </div>
            `;
            subjectList.appendChild(card);
        });
    }
}


// --- NEW EXTRACTION PAGE LOGIC (remains unchanged) ---
function handleExtractionPage() {
    const rubricUpload = document.getElementById('rubric-upload');
    const scriptsUpload = document.getElementById('scripts-upload');
    const rubricText = document.getElementById('rubric-text');
    const scriptsText = document.getElementById('scripts-text');
    const previewArea = document.getElementById('preview-area');
    const processBtn = document.getElementById('process-btn');
    const form = document.getElementById('extraction-form');
    const resultsArea = document.getElementById('results-area');

    let rubricFile = null;
    let scriptFiles = [];

    function processFiles() {
        console.log("Sending files to backend for processing...");
        processBtn.textContent = 'Processing...';
        processBtn.disabled = true;

        // Create a FormData object to send files
        const formData = new FormData();
        formData.append('rubric', rubricFile);
        scriptFiles.forEach(file => {
            formData.append('scripts', file);
        });

        // Use the fetch API to send the request to your Flask backend
        fetch('http://127.0.0.1:5000/process', {
            method: 'POST',
            body: formData,
        })
            .then(response => response.json())
            .then(data => {
                console.log('Success:', data);
                if (data.error) {
                    alert('An error occurred: ' + data.error);
                    processBtn.textContent = 'Process Scripts';
                    processBtn.disabled = false;
                    return;
                }

                // Show results section
                form.classList.add('hidden');
                resultsArea.classList.remove('hidden');

                // Display results (simple example)
                resultsArea.innerHTML = `
                <h2 class="text-xl font-bold text-gray-800 mb-4">Processing Complete!</h2>
                <p class="text-gray-600 mb-2">Results for: <strong>${data.fileName}</strong></p>
                <pre class="bg-gray-100 dark:bg-gray-800 p-4 rounded-lg text-sm">${JSON.stringify(data, null, 2)}</pre>
            `;

                // You can also add a "Go Back" button or redirect
                setTimeout(() => {
                    window.location.href = 'index.html';
                }, 5000); // Redirect after 5 seconds
            })
            .catch(error => {
                console.error('Error:', error);
                alert('Failed to connect to the backend. Is the Flask server running?');
                processBtn.textContent = 'Process Scripts';
                processBtn.disabled = false;
            });
    }

    rubricUpload.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            rubricFile = e.target.files[0];
            rubricText.textContent = `File selected: ${rubricFile.name}`;
            rubricText.classList.remove('text-gray-500');
            rubricText.classList.add('font-semibold', 'text-green-700');
            validateForm();
        }
    });

    scriptsUpload.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            scriptFiles = Array.from(e.target.files);
            scriptsText.textContent = `${scriptFiles.length} script(s) selected.`;
            scriptsText.classList.remove('text-gray-500');
            scriptsText.classList.add('font-semibold', 'text-green-700');
            displayPreviews();
            validateForm();
        }
    });

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        processFiles();
    });

    function validateForm() {
        if (rubricFile && scriptFiles.length > 0) {
            processBtn.disabled = false;
        } else {
            processBtn.disabled = true;
        }
    }

    function displayPreviews() {
        previewArea.innerHTML = '';
        scriptFiles.forEach(file => {
            const reader = new FileReader();
            reader.onload = (e) => {
                const imgContainer = document.createElement('div');
                imgContainer.className = 'relative p-2 border border-gray-200 rounded-lg';
                imgContainer.innerHTML = `<img src="${e.target.result}" class="w-full h-auto rounded-md">`;
                previewArea.appendChild(imgContainer);
            };
            reader.readAsDataURL(file);
        });
    }

    function processFiles() {
        processBtn.textContent = 'Processing...';
        processBtn.disabled = true;

        setTimeout(() => {
            saveExtractionData();
            form.classList.add('hidden');
            resultsArea.classList.remove('hidden');
            setTimeout(() => {
                window.location.href = 'index.html';
            }, 3000);

        }, 2500);
    }

    function saveExtractionData() {
        const newSubject = {
            name: `Subject ${Math.floor(Math.random() * 100)} - New`,
            date: new Date().toISOString().split('T')[0]
        };
        const existingSubjects = JSON.parse(localStorage.getItem('extractedSubjects')) || [];
        existingSubjects.push(newSubject);
        localStorage.setItem('extractedSubjects', JSON.stringify(existingSubjects));
    }
}

