const supabaseReady = window.supabase && window.FORZA_SUPABASE_URL && window.FORZA_SUPABASE_ANON_KEY && !window.FORZA_SUPABASE_URL.includes('PASTE_') && !window.FORZA_SUPABASE_ANON_KEY.includes('PASTE_');
const db = supabaseReady ? window.supabase.createClient(window.FORZA_SUPABASE_URL, window.FORZA_SUPABASE_ANON_KEY) : null;
let products=[], cart=[], pendingImageUrl='';
const money=n=>new Intl.NumberFormat('en-US').format(Number(n)||0)+' ج.س';
function escapeHtml(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function showSetupWarning(){document.getElementById('products').innerHTML='<div class="note">المتجر جاهز للربط، لكن قاعدة البيانات لم تُضبط بعد. اتبع خطوات ملف التعليمات لإضافة بيانات Supabase.</div>';}
async function loadProducts(){if(!db){showSetupWarning();return;}const {data,error}=await db.from('products').select('*').eq('active',true).order('created_at',{ascending:false});if(error){document.getElementById('products').innerHTML='<div class="note">تعذر تحميل المنتجات حالياً. راجع إعداد قاعدة البيانات.</div>';return;}products=data||[];render();}
function render(){const host=document.getElementById('products');host.innerHTML=products.map(p=>`<article class="card"><div class="product-img">${p.image_url?`<img src="${escapeHtml(p.image_url)}" alt="${escapeHtml(p.name)}" style="width:100%;height:100%;object-fit:cover">`:'FORZA'}</div><h3>${escapeHtml(p.name)}</h3><div class="meta">${escapeHtml(p.kind||'ملابس رجالية')} · ${escapeHtml(p.colors||'حسب المتوفر')} · ${escapeHtml(p.sizes||'حسب المتوفر')}</div><div class="price">${money(p.price)}</div><button style="margin-top:12px" onclick="addToCart('${p.id}')">أضف للسلة</button></article>`).join('')||'<p class="small">لا توجد منتجات منشورة حالياً.</p>';document.getElementById('count').textContent=cart.reduce((a,b)=>a+b.qty,0);}
function addToCart(id){const item=cart.find(x=>x.id===id);if(item)item.qty++;else cart.push({id,qty:1});render();alert('تمت إضافة المنتج للسلة');}
function openCart(){document.getElementById('cartItems').innerHTML=cart.length?cart.map(x=>{const p=products.find(y=>y.id===x.id);return p?`<div class="cartline"><span>${escapeHtml(p.name)} × ${x.qty}</span><b>${money(p.price*x.qty)}</b></div>`:''}).join(''):'السلة فارغة';document.getElementById('total').textContent=money(cart.reduce((s,x)=>s+(products.find(p=>p.id===x.id)?.price||0)*x.qty,0));document.getElementById('cartModal').style.display='block';}
function openAdmin(){document.getElementById('adminModal').style.display='block';checkAdmin();}
async function checkAdmin(){if(!db)return;const {data}=await db.auth.getSession();const logged=!!data.session;document.getElementById('adminLogin').style.display=logged?'none':'block';document.getElementById('adminPanel').style.display=logged?'block':'none';if(logged)loadAdminProducts();}
async function adminLogin(){if(!db){alert('أكمل إعداد Supabase أولاً.');return;}const email=document.getElementById('adminEmail').value.trim(),password=document.getElementById('adminPassword').value;const {error}=await db.auth.signInWithPassword({email,password});if(error){alert('تعذر تسجيل الدخول. تأكد من الحساب وكلمة المرور.');return;}checkAdmin();}
async function adminLogout(){await db.auth.signOut();checkAdmin();}
async function loadOrders() {
  if (!db) return;

  const { data, error } = await db
    .from('orders')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) {
    document.getElementById('adminOrders').textContent =
      'تعذر عرض الطلبات.';
    return;
  }

  const orders = await Promise.all((data || []).map(async o => {
    let receiptUrl = '';

    if (o.receipt_path) {
      const { data: file } = await db.storage
        .from('transfer-receipts')
        .createSignedUrl(o.receipt_path, 3600);

      receiptUrl = file?.signedUrl || '';
    }

    return { ...o, receiptUrl };
  }));

  document.getElementById('adminOrders').innerHTML =
    orders.map(o => `
      <div class="admin-item">
        <div class="admin-item-info">
          <b>${escapeHtml(o.customer_name)}</b><br>
          ${escapeHtml(o.phone)} · ${money(o.total)}<br>
          ${escapeHtml(o.address)}<br>
          <small>${escapeHtml(o.status)}</small><br>
          ${
            o.receiptUrl
              ? `<a href="${escapeHtml(o.receiptUrl)}" target="_blank" rel="noopener">مشاهدة إيصال التحويل</a>`
              : 'لا يوجد إيصال مرفق'
          }
        </div>
        <button class="secondary"
          onclick="setOrderStatus('${o.id}','confirmed')">تأكيد</button>
        <button class="danger"
          onclick="setOrderStatus('${o.id}','cancelled')">إلغاء</button>
      </div>
    `).join('') || 'لا توجد طلبات بعد.';
}
function renderAdmin(){document.getElementById('adminProducts').innerHTML=products.map(p=>`<div class="admin-item"><div class="admin-thumb">${p.image_url?`<img src="${escapeHtml(p.image_url)}" style="width:58px;height:58px;object-fit:cover">`:'FORZA'}</div><div class="admin-item-info"><b>${escapeHtml(p.name)}</b><br>${money(p.price)}</div><div class="admin-item-actions"><button class="secondary" onclick="editProduct('${p.id}')">تعديل</button><button class="danger" onclick="deleteProduct('${p.id}')">حذف</button></div></div>`).join('')||'<p class="small">لا توجد منتجات.</p>';}
function resetProductForm(){const f=document.getElementById('productForm');f.reset();f.elements.id.value='';pendingImageUrl='';document.getElementById('imagePreview').textContent='لم يتم اختيار صورة جديدة';document.getElementById('saveProductBtn').textContent='حفظ المنتج';}
function editProduct(id){const p=products.find(x=>x.id===id);if(!p)return;const f=document.getElementById('productForm');f.elements.id.value=p.id;f.elements.name.value=p.name;f.elements.price.value=p.price;f.elements.kind.value=p.kind||'';f.elements.colors.value=p.colors||'';f.elements.sizes.value=p.sizes||'';pendingImageUrl=p.image_url||'';document.getElementById('imagePreview').textContent=p.image_url?'الصورة الحالية محفوظة':'لم يتم اختيار صورة';document.getElementById('saveProductBtn').textContent='حفظ التعديل';}
async function deleteProduct(id){if(!confirm('متأكد من حذف المنتج؟'))return;const {error}=await db.from('products').delete().eq('id',id);if(error){alert('تعذر الحذف. تأكد من تسجيل الدخول وصلاحيات الإدارة.');return;}await loadAdminProducts();}
document.getElementById('productForm').addEventListener('change',async e=>{if(e.target.name!=='image'||!e.target.files?.[0])return;const file=e.target.files[0];if(file.size>4*1024*1024){alert('اختار صورة أقل من 4 ميغابايت.');e.target.value='';return;}if(!db)return;const ext=(file.name.split('.').pop()||'jpg').replace(/[^a-z0-9]/gi,'');const path=`${crypto.randomUUID()}.${ext}`;const {error}=await db.storage.from('product-images').upload(path,file,{upsert:true,contentType:file.type});if(error){alert('تعذر رفع الصورة. تأكد من إعداد مخزن الصور.');return;}const {data}=db.storage.from('product-images').getPublicUrl(path);pendingImageUrl=data.publicUrl;document.getElementById('imagePreview').textContent='تم رفع الصورة بنجاح.';});
document.getElementById('productForm').addEventListener('submit',async e=>{e.preventDefault();if(!db){alert('أكمل إعداد Supabase أولاً.');return;}const f=e.target,id=f.elements.id.value;const item={name:f.elements.name.value.trim(),price:Number(f.elements.price.value),kind:f.elements.kind.value.trim(),colors:f.elements.colors.value.trim(),sizes:f.elements.sizes.value.trim(),image_url:pendingImageUrl||null,active:true};let result=id?await db.from('products').update(item).eq('id',id):await db.from('products').insert(item);if(result.error){alert('لم يتم حفظ المنتج. تأكد أنك مسجل كمدير وأن قاعدة البيانات مضبوطة.');return;}resetProductForm();await loadAdminProducts();alert('تم حفظ المنتج في قاعدة البيانات.');});
function closeModal(id){document.getElementById(id).style.display='none';}
function checkout(){if(!cart.length){alert('السلة فارغة');return;}closeModal('cartModal');document.getElementById('checkoutModal').style.display='block';}
document.getElementById('orderForm').addEventListener('submit', async e => {
  e.preventDefault();

  if (!db) {
    alert('المتجر غير مربوط بقاعدة البيانات.');
    return;
  }

  const f = e.target;
  const file = f.elements.receipt.files[0];

  if (!file) {
    alert('ارفع صورة إيصال التحويل أولاً.');
    return;
  }

  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    alert('ارفع صورة بصيغة JPG أو PNG أو WEBP.');
    return;
  }

  if (file.size > 4 * 1024 * 1024) {
    alert('حجم الصورة يجب أن يكون أقل من 4 ميغابايت.');
    return;
  }

  const orderItems = cart.map(x => {
    const p = products.find(y => y.id === x.id);
    return p ? {
      product_id: p.id,
      name: p.name,
      price: Number(p.price),
      quantity: x.qty
    } : null;
  }).filter(Boolean);

  if (!orderItems.length) {
    alert('السلة فارغة.');
    return;
  }

  const path = `${crypto.randomUUID()}.${file.type.split('/')[1]}`;

  const { error: uploadError } = await db.storage
    .from('transfer-receipts')
    .upload(path, file, {
      upsert: false,
      contentType: file.type
    });

  if (uploadError) {
    alert('تعذر رفع صورة الإيصال. حاول مرة أخرى.');
    return;
  }

  const payload = {
    customer_name: f.elements.name.value.trim(),
    phone: f.elements.phone.value.trim(),
    address: f.elements.address.value.trim(),
    payment_method: f.elements.payment.value,
    items: orderItems,
    total: orderItems.reduce((s, x) => s + x.price * x.quantity, 0),
    status: 'new',
    receipt_path: path
  };

  const { error } = await db.from('orders').insert(payload);

  if (error) {
    await db.storage.from('transfer-receipts').remove([path]);
    alert('تعذر إرسال الطلب. حاول مرة أخرى.');
    return;
  }

  document.getElementById('done').style.display = 'block';
  document.getElementById('done').textContent =
    'تم استلام طلبك وصورة الإيصال بنجاح.';

  cart = [];
  render();
  f.reset();
});
async function loadOrders(){if(!db)return;const {data,error}=await db.from('orders').select('*').order('created_at',{ascending:false}).limit(50);if(error){document.getElementById('adminOrders').textContent='تعذر عرض الطلبات. تأكد من صلاحيات المدير.';return;}document.getElementById('adminOrders').innerHTML=(data||[]).map(o=>`<div class="admin-item"><div class="admin-item-info"><b>${escapeHtml(o.customer_name)}</b><br>${escapeHtml(o.phone)} · ${money(o.total)}<br><span>${escapeHtml(o.address)}</span><br><small>${escapeHtml(o.status)}</small></div><button class="secondary" onclick="setOrderStatus('${o.id}','confirmed')">تأكيد</button><button class="danger" onclick="setOrderStatus('${o.id}','cancelled')">إلغاء</button></div>`).join('')||'لا توجد طلبات بعد.';}
async function setOrderStatus(id,status){const {error}=await db.from('orders').update({status}).eq('id',id);if(error){alert('تعذر تحديث حالة الطلب.');return;}loadOrders();}
if(db){db.auth.onAuthStateChange(()=>checkAdmin());}else{showSetupWarning();}
async function loadAdminProducts() {
  if (!db) return;

  const { data, error } = await db
    .from('products')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    document.getElementById('adminProducts').textContent = 'تعذر تحميل المنتجات.';
    console.error(error);
    return;
  }

  products = data || [];
  renderAdmin();
  await loadOrders();
}
loadProducts();
