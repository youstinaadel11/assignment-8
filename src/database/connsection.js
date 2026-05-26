import { MongoClient } from 'mongodb';

const url = process.env.MONGODB_URI || 'mongodb://localhost:27017';
const dbName = process.env.DB_NAME || 'myProject';

let db;


export const databaseconnection=async()=>{
    if (db) {
        return db;
    }
    const ensureBooksCollection = async (db) => {
        try {
            await db.createCollection('books', {
                validator: booksCollectionValidator,
                validationLevel: 'strict',
                validationAction: 'error'
            });
        } catch (error) {
            if (!isNamespaceExistsError(error)) {
                throw error;
            }
    
            await db.command({
                collMod: 'books',
                validator: booksCollectionValidator,
                validationLevel: 'strict',
                validationAction: 'error'
            });
        }
    };
    

    const client = new MongoClient(url);

    await client.connect();
    console.log('Connected successfully to server');

    db = client.db(dbName);
    return db;
}