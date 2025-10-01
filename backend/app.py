import os
import pytesseract
from flask import Flask, request, jsonify
from flask_cors import CORS
from PIL import Image
import pandas as pd

# --- CONFIGURATION ---
# If you installed Tesseract elsewhere, update this path.
# For Windows:
pytesseract.pytesseract.tesseract_cmd = r'C:\Program Files\Tesseract-OCR\tesseract.exe'
# For macOS/Linux, Tesseract is usually in the PATH, so you might not need the line above.

UPLOAD_FOLDER = 'uploads'
if not os.path.exists(UPLOAD_FOLDER):
    os.makedirs(UPLOAD_FOLDER)

app = Flask(__name__)
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
CORS(app) # Allows requests from your front-end

# --- IMAGE PROCESSING & OCR FUNCTION ---
def extract_marks_from_script(image_path):
    """
    Performs OCR on a specific region of the answer script image to extract marks.
    This is a simplified example. A real-world version would be more robust.
    """
    try:
        img = Image.open(image_path)
        
        # IMPORTANT: Define the region (bounding box) where the marks are.
        # Format is (left, upper, right, lower) pixels.
        # You MUST adjust these coordinates to fit your answer script's layout.
        marks_box = (150, 650, 800, 800) # Example coordinates for the "Marks Awarded" row
        cropped_img = img.crop(marks_box)
        
        # 

        # Use Tesseract to extract text from the cropped image
        # The config helps Tesseract recognize digits and sparse text
        ocr_config = r'--oem 3 --psm 6 outputbase digits'
        extracted_text = pytesseract.image_to_string(cropped_img, config=ocr_config)
        
        # Clean up the extracted text to get only numbers
        marks_list = [int(s) for s in extracted_text.split() if s.isdigit()]
        
        # Based on your script image, we expect marks for Q1a, 1b, 1c...
        # Let's assume the question numbers are fixed for this example.
        question_labels = ['1a', '1b', '1c', '2', '3a', '3b', '4a', '4b', '5a', '5b']
        
        # Pair labels with extracted marks
        marks_data = dict(zip(question_labels, marks_list))
        
        return marks_data

    except Exception as e:
        print(f"Error processing image {image_path}: {e}")
        return None

# --- API ENDPOINT ---
@app.route('/process', methods=['POST'])
def process_files():
    # 1. Get uploaded files
    if 'rubric' not in request.files or 'scripts' not in request.files:
        return jsonify({"error": "Rubric or script files are missing"}), 400

    rubric_file = request.files['rubric']
    script_files = request.files.getlist('scripts') # For multiple images

    # For simplicity, we'll just process the first script image
    if not script_files:
        return jsonify({"error": "No script images provided"}), 400

    script_file = script_files[0]
    
    # 2. Save the script image temporarily
    script_filename = os.path.join(app.config['UPLOAD_FOLDER'], script_file.filename)
    script_file.save(script_filename)

    # 3. Perform OCR to get marks
    extracted_marks = extract_marks_from_script(script_filename)
    if extracted_marks is None:
        return jsonify({"error": "Failed to extract marks from the script."}), 500

    # 4. Process the rubric (using pandas for CSV/Excel)
    try:
        # Assuming the rubric is a CSV with 'Question', 'CO', 'Max Marks' columns
        df_rubric = pd.read_csv(rubric_file)
        rubric_mapping = df_rubric.set_index('Question')['CO'].to_dict()
    except Exception as e:
        return jsonify({"error": f"Failed to parse rubric file: {e}"}), 400
        
    # 5. Map Marks to COs
    co_marks = {}
    for q_label, mark in extracted_marks.items():
        co = rubric_mapping.get(q_label)
        if co:
            co_marks.setdefault(co, {'awarded': 0})
            co_marks[co]['awarded'] += mark
            
    # Clean up the saved file
    os.remove(script_filename)

    # 6. Return the final result as JSON
    return jsonify({
        "status": "success",
        "fileName": script_file.filename,
        "extractedMarks": extracted_marks,
        "coMapping": co_marks
    })

if __name__ == '__main__':
    app.run(debug=True, port=5000)