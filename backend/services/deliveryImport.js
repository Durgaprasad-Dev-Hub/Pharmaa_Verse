const { Transform, Writable } = require('node:stream');
const { pipeline } = require('node:stream/promises');
const { createBatch } = require('./batchService');
const { problem } = require('../utils/validation');

const header = 'medicineId,supplierId,lot,expiry,quantity';
const maxBytes = 5 * 1024 * 1024;

async function importDelivery(request) {
  let buffer = '';
  let bytes = 0;
  let lineNumber = 0;
  let fileError;
  let storageError;
  const result = { created: 0, rejected: 0, errors: [] };
  request.setEncoding('utf8');

  function readLine(stream, value) {
    lineNumber++;
    const line = value.trim();
    if (lineNumber === 1) {
      if (line !== header) fileError = problem(400, 'Use this CSV header: ' + header);
      return;
    }
    if (line && !fileError) stream.push({ number: lineNumber, line });
  }

  const lines = new Transform({
    readableObjectMode: true,
    decodeStrings: false,
    transform(chunk, encoding, done) {
      bytes += Buffer.byteLength(chunk);
      if (bytes > maxBytes) fileError = problem(413, 'The CSV exceeds 5 MB.');
      if (fileError) return done();
      const parts = (buffer + chunk).split('\n');
      buffer = parts.pop();
      for (const line of parts) readLine(this, line);
      if (buffer.length > 4096) fileError = problem(400, 'A CSV row exceeds 4096 characters.');
      done();
    },
    flush(done) {
      if (buffer && !fileError) readLine(this, buffer);
      done();
    }
  });

  async function saveLine(entry) {
    if (storageError) return;
    try {
      const columns = entry.line.split(',');
      for (let index = 0; index < columns.length; index++) {
        columns[index] = columns[index].trim();
      }
      if (columns.length !== 5 || !/^\d+$/.test(columns[4])) {
        throw problem(400, 'Expected five columns with a whole-number quantity.');
      }
      const batch = {
        medicineId: columns[0],
        supplierId: columns[1],
        lot: columns[2],
        expiry: columns[3],
        quantity: Number(columns[4])
      };
      await createBatch(batch);
      result.created++;
    } catch (error) {
      if (error.status >= 400 && error.status < 500) {
        result.rejected++;
        if (result.errors.length < 100) result.errors.push({ line: entry.number, message: error.message });
      } else {
        storageError = error;
      }
    }
  }

  const batches = new Writable({
    objectMode: true,
    write(entry, encoding, done) {
      saveLine(entry).then(function () {
        done();
      }, done);
    }
  });

  await pipeline(request, lines, batches);
  if (storageError) throw storageError;
  if (fileError) {
    if (result.created) fileError.message += ' Earlier valid rows were saved: ' + result.created + '.';
    throw fileError;
  }
  if (!result.created && !result.rejected) throw problem(400, 'The CSV has no delivery rows.');
  return result;
}

module.exports = { importDelivery };
