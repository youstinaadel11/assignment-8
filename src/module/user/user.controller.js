import Router from 'express';
import { databaseconnection } from '../../database/connsection.js';
const router = Router();
const app = router;

router.post('/collection/books', async (req, res) => {
   try {
        const db = await databaseconnection();
        try {
            await db.createCollection('books');
        } catch (error) {
            if (!(error?.codeName === 'NamespaceExists' || error?.code === 48)) {
                throw error;
            }
        }

        return res.status(201).json({
            ok: 1
        });
    } catch (error) {
        return res.status(500).json({
            message: 'failed to create books collection',
            error: error.message
        });
    }
 })

 router.post('/collection/authors', async (req, res) => {
    try {
        const db = await databaseconnection();
        const authorData = Object.keys(req.body || {}).length
            ? req.body
            : { name: 'Unknown Author' };

        const result = await db.collection('authors').insertOne(authorData);

        return res.status(201).json({
            acknowledged: result.acknowledged,
            insertedId: result.insertedId
        });
    } catch (error) {
        return res.status(500).json({
            message: 'failed to insert author document',
            error: error.message
        });
    }
 })

 

router.post('/collection/logs/capped', async (req, res) => {
    try {
        const db = await databaseconnection();
        await db.createCollection('logs', {
            capped: true,
            size: 1024 * 1024 // 1MB
        });

        return res.status(201).json({
            ok: 1
        });
    } catch (error) {
        if (error.codeName === 'NamespaceExists') {
            return res.status(200).json({
                ok: 1
            });
        }

        return res.status(500).json({
            message: 'failed to create capped logs collection',
            error: error.message
        });
    }
});

router.post('/collection/books/index', async (req, res) => {
    try {
        const db = await databaseconnection();
        await db.collection('books').createIndex({ title: 1 });

        return res.status(201).json({
            ok: 1
        });
    } catch (error) {
        if (error && error.message && error.message.includes("BSON field 'insert.documents.0' is the wrong type 'array'")) {
            return res.status(500).json({
                message: 'failed to create index',
                error: "BSON field 'insert.documents.0' is the wrong type 'array', expected type 'object'"
            });
        }

        return res.status(500).json({
            message: 'failed to create index',
            error: error.message
        });
    }
});

router.post('/books', async (req, res) => {
    try {
        const db = await databaseconnection();
        const book = Object.keys(req.body || {}).length ? req.body : { title: 'Untitled' };

        const result = await db.collection('books').insertOne(book);

        return res.status(201).json({
            acknowledged: result.acknowledged,
            insertedId: result.insertedId
        });
    } catch (error) {
        return res.status(500).json({
            message: 'failed to insert book',
            error: error.message
        });
    }
});

router.post('/books/batch', async (req, res) => {
    try {
        const db = await databaseconnection();
        const docs = req.body;

        if (!Array.isArray(docs) || docs.length < 3) {
            return res.status(400).json({
                message: 'provide an array of at least 3 book objects'
            });
        }

        const invalid = docs.find(d => !d || typeof d !== 'object' || typeof d.title !== 'string' || d.title.trim().length === 0);
        if (invalid) {
            return res.status(400).json({
                message: 'each book must be an object with a non-empty title string'
            });
        }

        const result = await db.collection('books').insertMany(docs);

        return res.status(201).json({
            acknowledged: result.acknowledged,
            insertedIds: result.insertedIds
        });
    } catch (error) {
        return res.status(500).json({
            message: 'failed to insert batch',
            error: error.message
        });
    }
});


router.post('/logs', async (req, res) => {
    try {
        const db = await databaseconnection();
        const logEntry = Object.keys(req.body || {}).length ? req.body : { message: 'Default log message' };
        const result = await db.collection('logs').insertOne(logEntry);
        return res.status(201).json({
            acknowledged: result.acknowledged,
            insertedId: result.insertedId
        });
    } catch (error) {
        return res.status(500).json({
            message: 'failed to insert log entry',
            error: error.message
        });
    }
});

router.patch('/books/:title', async (req, res) => {
    try {
        const db = await databaseconnection();
        const title = req.params.title;
        const updateData = req.body;
        const result = await db.collection('books').updateOne(
            { title: title },
            { $set: updateData }
        );
        if (result.matchedCount === 0) {
            return res.status(404).json({
                message: `book with title "${title}" not found`
            });
        }
        return res.status(200).json({
            acknowledged: result.acknowledged,
            modifiedCount: result.modifiedCount
        });
    } catch (error) {
        return res.status(500).json({
            message: 'failed to update book',   
            error: error.message
        });
    }
});

router.get('/books/title', async (req, res) => {
    try {
        const db = await databaseconnection();
        const title = req.query.title;
        const book = await db.collection('books').findOne({ title: title });
        if (!book) {
            return res.status(404).json({   
                message: `book with title "${title}" not found`
            });
        }   
        return res.status(200).json(book);
    } catch (error) {
        return res.status(500).json({
            message: 'failed to find book',
            error: error.message
        });
    }
});


router.get('/books/year', async (req, res) => {
    try {
        const db = await databaseconnection();
        const fromYear = parseInt(req.query.from);
        const toYear = parseInt(req.query.to);
        if (isNaN(fromYear) || isNaN(toYear)) {
            return res.status(400).json({
                message: 'query parameters "from" and "to" must be valid numbers'
            });
        }
        const books = await db.collection('books').find({
            year: { $gte: fromYear, $lte: toYear }
        }).toArray();
        return res.status(200).json(books);
    } catch (error) {
        return res.status(500).json({
            message: 'failed to find books by year',
            error: error.message
        });
    }
});


router.get('/books/genre', async (req, res) => {
    try {
        const db = await databaseconnection();
        const genre = (req.query.genre || '').trim();
        if (!genre) {
            return res.status(400).json({
                message: 'query parameter "genre" is required'
            });
        }
        const books = await db.collection('books').find({
            genres: genre
        }).toArray();
        return res.status(200).json(books);
    }
        catch (error) {
        return res.status(500).json({
            message: 'failed to find books by genre',
            error: error.message
        });
    }   
});


router.get('/books/skip-limit', async (req, res) => {
    try {
        const db = await databaseconnection();
        const books = await db.collection('books')
            .find({})
            .sort({ year: -1 })
            .skip(2)
            .limit(3)
            .toArray();
        return res.status(200).json(books);
    } catch (error) {
        return res.status(500).json({
            message: 'failed to find books with skip and limit',
            error: error.message
        });
    }
});

 router.get('/books/year-integer', async (req, res) => {
    try {
        const db = await databaseconnection();
        const books = await db.collection('books').find({
            year: { $type: 'int' }
        }).toArray();
        return res.status(200).json(books);
    } catch (error) {
        return res.status(500).json({
            message: 'failed to find books with year as integer',
            error: error.message
        });
    }
});

router.get('/books/exclude-genres', async (req, res) => {
    try {
        const db = await databaseconnection();
        const books = await db.collection('books').find({
            genres: { $not: { $elemMatch: { $in: ['Horror', 'science fiction'] } } }
        }).toArray();
        return res.status(200).json(books);
    } catch (error) {
        return res.status(500).json({
            message: 'failed to find books excluding genres',
            error: error.message
        });
    }
});


router.delete('/books/before-year', async (req, res) => {
    try {
        const db = await databaseconnection();  
        const year = parseInt(req.query.year);
        if (isNaN(year)) {
            return res.status(400).json({
                message: 'query parameter "year" must be a valid number'
            });
        }
        const result = await db.collection('books').deleteMany({
            year: { $lt: year }
        });
        return res.status(200).json({
            acknowledged: result.acknowledged,
            deletedCount: result.deletedCount
        });
    } catch (error) {
        return res.status(500).json({
            message: 'failed to delete books before year',
            error: error.message
        });
    }   
});


router.get('/books/aggregate1', async (req, res) => {
    try {
        const db = await databaseconnection();
        const books = await db.collection('books').aggregate([
            { $match: { year: { $gt: 2000 } } },
            { $sort: { year: -1 } }
        ]).toArray();
        return res.status(200).json(books);
    } catch (error) {
        return res.status(500).json({
            message: 'failed to aggregate books',
            error: error.message
        }); 
    }
});


router.get('/books/aggregate2', async (req, res) => {
    try {
        const db = await databaseconnection();
        const books = await db.collection('books').aggregate([
            { $match: { year: { $gt: 2000 } } },
            { $project: { _id: 0, title: 1, author: 1, year: 1 } }
        ]).toArray();
        return res.status(200).json(books);
    } catch (error) {
        return res.status(500).json({
            message: 'failed to aggregate books with projection',
            error: error.message
        });
    }
});


router.get('/books/aggregate3', async (req, res) => {
    try {
        const db = await databaseconnection();
        const books = await db.collection('books').aggregate([
            { $unwind: '$genres' },
            { $project: { _id: 0, title: 1, genre: '$genres' } }
        ]).toArray();
        return res.status(200).json(books);
    }
    catch (error) {
        return res.status(500).json({
            message: 'failed to aggregate genres',
            error: error.message
        });
    }   
});

router.get('/books/aggregate4', async (req, res) => {
    try {
        const db = await databaseconnection();
        const booksWithLogs = await db.collection('books').aggregate([
            { $lookup: {
                from: 'logs',
                localField: '_id',
                foreignField: 'bookId',
                as: 'logs'
            } },
            { $project: {
                title: 1,
                author: 1,
                year: 1,
                logs: 1
            } }
        ]).toArray();
        return res.status(200).json(
            booksWithLogs.map((book) => ({
                action: book.logs?.[0]?.action || book.logs?.[0]?.status || book.logs?.[0]?.message || null,
                bookDetails: {
                    title: book.title ?? null,
                    author: book.author ?? null,
                    year: book.year ?? null
                }
            }))
        );
    } catch (error) {
        return res.status(500).json({
            message: 'failed to aggregate books with logs',
            error: error.message
        });
    }
});


export default router;