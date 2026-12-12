export async function extractDocument(file:File):Promise<string>{
 if(file.size>10*1024*1024)throw Error('File exceeds 10 MB. Use a redacted, smaller document.');
 const name=file.name.toLowerCase();let text='';
 if(name.endsWith('.txt'))text=await file.text();
 else if(name.endsWith('.docx')){const mammoth=await import('mammoth');text=(await mammoth.extractRawText({arrayBuffer:await file.arrayBuffer()})).value;}
 else if(name.endsWith('.pdf')){const pdfjs=await import('pdfjs-dist');const worker=await import('pdfjs-dist/build/pdf.worker.min.mjs?url');pdfjs.GlobalWorkerOptions.workerSrc=worker.default;const loadingTask=pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer())});const pdf=await loadingTask.promise;try{if(pdf.numPages>60)throw Error('Document exceeds 60 pages.');for(let p=1;p<=pdf.numPages;p++){const page=await pdf.getPage(p);const content=await page.getTextContent();text+=content.items.map(x=>'str'in x?x.str:'').join(' ')+'\n';}}finally{await loadingTask.destroy();}}
 else throw Error('Choose a PDF, DOCX or TXT file.');
 if(!text.trim())throw Error('No text found. Scanned documents need OCR; paste a redacted text version.');
 if(text.length>60000)throw Error('Extracted text exceeds 60,000 characters. Please shorten the document.');return text;
}
