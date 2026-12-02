const { timingSafeEqual } = require('crypto');
const express = require('express');
const fs =require('fs');
const bcrypt=require('bcrypt');
const session=require('express-session');
const path = require('path');
const app = express();
const port = process.env.PORT || 3000;

app.use(express.json());
app.use(express.urlencoded({extended:true}));
app.use(express.static(path.join(__dirname,'public')));
app.use(session({
    secret:'your-secret-key',
    resave:false,
    saveUninitialized:true,
    cookie:{
        maxAge:5*60*1000,
        secure:false,
        httpOnly:true
    }
}))
app.use((req,res,next)=>{
    res.header('Access-control-Allow-Origin','*');
    next();
})
const users={
    'ummah@gmail.com':{
        password:'$2b$10$EQK3KpbZ2oC7wt6sQGjvEuTYRco42IsOQTsZ/fPqV.Rb6IdJ6PMFO',
        name:'Admin'
    }
};
app.post('/api/login',async(req,res)=>{
    const{email,password}=req.body;
    if(!users[email]){
        return res.json({success:false,message:'User not found'});
    }
    const isValid =await bcrypt.compare(password,users[email].password);
    if(isValid){
        req.session.user=email;
        res.json({success:true,message:'login successful',user:users[email].name});
    }else{
        res.json({success:false,message:'Invalid Password'});
    }
});
app.get('/api/logout',(req,res)=>{
    req.session.destroy();
    res.json({success:true,message:'Logged out'});
});
app.get('/api/check-auth',(req,res)=>{
    if(req.session.user){
        res.json({loggedIn:true,user:req.session.user});
    }else{
        res.json({loggedIn:false});
    }
});

const dataFile = path.join(__dirname,'data','prayer-times.json');

function loadData(){
    try{
        const data=fs.readFileSync(dataFile,'utf8');
        return JSON.parse(data);
    }catch(error){
        console.log('Creating new data file...');
        return{};
    }
}
function saveData(data){
    fs.writeFileSync(dataFile,JSON.stringify(data,null,2));
    console.log('✅ Data saved!');
}

app.get('/api/cities', (req, res) => {
    const prayerData = loadData();
    res.json({
        success: true,
        cities: Object.keys(prayerData)
    });
});

app.get('/api/namaz/:city',(req,res)=>{
    const prayerData=loadData();
    const city=req.params.city.toLowerCase();
    const today=new Date().toISOString().split('T')[0];
    if (prayerData[city]&&prayerData[city][today]){
        res.json({
            success:true,
            city:city,
            date:today,
            timings:prayerData[city][today]
        });
    }else{
        res.json({
            success:false,
            message:`NO prayer times found fro ${city} on ${today}`
        });
    }
});

function isAdmin(req,res,next){
    if(req.session.user && req.session.user==='ummah@gmail.com'){
        next();
    }else{
        res.redirect('/login.html');
    }
}
app.get('/admin',isAdmin,(req,res)=>{
    res.sendFile(path.join(__dirname,'public','admin.html'));
});

app.post('/admin/add-times',isAdmin,(req,res)=>{
    const prayerData=loadData();
    const {city,date,tahajud,sheri,fajr,tulu,ishraq,chast,dhuhr,asr,iftar,maghrib,isha}=req.body;
    if (!city||!date||!tahajud||!sheri||!fajr||!tulu||!ishraq||!chast||!dhuhr||!asr||!iftar||!maghrib||!isha)
    {
        return res.json({success:false,message:'All fields are required!'});
    }
    const cityName=city.toLowerCase();
    if(!prayerData[cityName]){
        prayerData[cityName]={};
    }
    prayerData[cityName][date]={
        tahajud:tahajud,
        sheri:sheri,
        fajr:fajr,
        tulu:tulu,
        ishraq:ishraq,
        chast:chast,
        dhuhr:dhuhr,
        asr:asr,
        iftar:iftar,
        maghrib:maghrib,
        isha:isha
    };
    saveData(prayerData);
    res.json({
        success:true,
        message:`✅ prayer timed for ${city} on ${date} added successfully!`
    });
});

app.post('/admin/delete-times',isAdmin,(req,res)=>{
    const prayerData=loadData();
    const {city,date}=req.body;
    const cityName=city.toLowerCase();
    if(prayerData[cityName]&&prayerData[cityName][date]){
        delete prayerData[cityName][date];
        if(Object.keys(prayerData[cityName]).length === 0){
            delete prayerData[cityName];
        }
        saveData(prayerData);
        res.json({success:true,message:`✅ Deleted times for ${city} on ${date}`});
    }else{
        res.json({success:false,message:'Data not found'});
    }
});

app.get('/admin/get-dates/:city',isAdmin,(req,res)=>{
    const prayerData=loadData();
    const city = req.params.city.toLowerCase();
    if(prayerData[city]){
        res.json({
            success:true,
            dates:Object.keys(prayerData[city])
        });
    }else{
        res.json({success:false,dates:[]});
    }
});

app.listen(port,()=>{
    console.log(`\n✅ Server is running!`);
    console.log(`✅ Cities API: http://localhost:${port}/api/cities`);
    console.log(`✅ Public API: http://localhost:${port}/api/namaz/guntur`);
    console.log(`👑 Admin Panel: http://localhost:${port}/admin`);
    console.log(`📱 Frontend App: http://localhost:${port}\n`);
});
