import express from 'express';
import {databaseconnection} from './src/database/connsection.js'
import userRouter from './src/module/user/user.controller.js';

const booksCollectionValidator = {
    $jsonSchema: {
        bsonType: 'object',
        required: ['title'],
        properties: {
            title: {
                bsonType: 'string',
                minLength: 1,
                description: 'title must be a non-empty string'
            }
        }
    }
};

const isNamespaceExistsError = (error) =>
    error?.codeName === 'NamespaceExists' || error?.code === 48;




export const bootstrap=()=>{
 const app=express()
 app.use(express.json())

 app.use(userRouter)



app.listen(3000,()=>{
    console.log('server is running on port 3000')
})



}