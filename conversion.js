import Papa from 'papaparse';

function handleFileUpload(event) {
  const file = event.target.files[0];
  if (!file) return;

  Papa.parse(file, {
    header: true,        // Uses the first row as JSON object keys
    skipEmptyLines: true, // Ignores blank rows at the end of files
    dynamicTyping: true,  // Automatically converts numbers and booleans
    complete: (results) => {
      console.log('Parsed JSON:', results.data);
      // Save results.data to state or send to your database/API
    },
    error: (error) => {
      console.error('Error parsing CSV:', error);
    }
  });
}
