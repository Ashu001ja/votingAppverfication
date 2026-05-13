const monoogse=require('mongoose');
const MONGO_URI=process.env.MONGO_URI;

const dbconnection=()=>monoogse.connect(MONGO_URI).then(()=>{
    console.log('Connected to MongoDB');
}).catch((err)=>{
    console.log(err)
});

module.exports=dbconnection;