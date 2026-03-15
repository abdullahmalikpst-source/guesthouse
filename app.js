// State Management
let currentBooking = {
    checkIn: '',
    checkOut: '',
    adults: 2,
    children: 0,
    room: null,
    totalNights: 0,
    totalPrice: 0
};

// Mock Room Data (Will be fetched from Google Sheets via n8n Webhook)
const roomsData = [
    {
        id: 'R001',
        type: 'Standard Room',
        pricePKR: 15000,
        priceUSD: 55,
        capacity: 2,
        image: 'https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=800&q=80',
        facilities: ['Free Wi-Fi', 'Air Conditioning', 'Queen Bed', 'Smart TV']
    },
    {
        id: 'R002',
        type: 'Deluxe Suite',
        pricePKR: 25000,
        priceUSD: 90,
        capacity: 3,
        image: 'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=800&q=80',
        facilities: ['City View', 'King Bed', 'Minibar', 'Lounge Area']
    },
    {
        id: 'R003',
        type: 'Executive Suite',
        pricePKR: 40000,
        priceUSD: 145,
        capacity: 4,
        image: 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=800&q=80',
        facilities: ['Panoramic View', 'Workspace', 'Jacuzzi', 'Butler Service']
    }
];

// Initialize Defaults
document.addEventListener('DOMContentLoaded', () => {
    // Set default dates
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    document.getElementById('checkin').valueAsDate = today;
    document.getElementById('checkout').valueAsDate = tomorrow;
});

// View Navigation
function showView(viewId) {
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    document.getElementById(`view-${viewId}`).classList.add('active');
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Handle Room Search
function handleSearch(e) {
    if (e) e.preventDefault();

    currentBooking.checkIn = document.getElementById('checkin').value;
    currentBooking.checkOut = document.getElementById('checkout').value;
    currentBooking.adults = parseInt(document.getElementById('adults').value);
    currentBooking.children = parseInt(document.getElementById('children').value);

    // Calculate nights
    const ci = new Date(currentBooking.checkIn);
    const co = new Date(currentBooking.checkOut);
    const timeDiff = co.getTime() - ci.getTime();
    currentBooking.totalNights = Math.ceil(timeDiff / (1000 * 3600 * 24));

    if (currentBooking.totalNights <= 0) {
        alert("Check-out date must be after check-in date");
        return;
    }

    const totalGuests = currentBooking.adults + currentBooking.children;
    document.getElementById('search-criteria-summary').innerText =
        `${currentBooking.checkIn} to ${currentBooking.checkOut} • ${currentBooking.totalNights} Night(s) • ${totalGuests} Guest(s)`;

    renderRooms(totalGuests);
    showView('results');
}

// Render available rooms based on capacity
function renderRooms(guestsCount) {
    const container = document.getElementById('results-container');
    container.innerHTML = '';

    // Simulate API Fetching - Filter by capacity
    const availableRooms = roomsData.filter(r => r.capacity >= guestsCount);

    if (availableRooms.length === 0) {
        container.innerHTML = `<p class="text-muted">No rooms available for ${guestsCount} guests. Please try adjusting your search criteria.</p>`;
        return;
    }

    availableRooms.forEach(room => {
        const card = document.createElement('div');
        card.className = 'room-card';
        card.innerHTML = `
            <img src="${room.image}" alt="${room.type}" class="room-img">
            <div class="room-details">
                <h3>${room.type}</h3>
                <p class="text-muted"><i class="fa-solid fa-user-group"></i> Max Capacity: ${room.capacity}</p>
                <div class="room-faci">
                    ${room.facilities.map(f => `<span style="background:#eee;padding:2px 6px;border-radius:4px;margin-right:5px;display:inline-block;margin-top:5px;">✓ ${f}</span>`).join('')}
                </div>
                <div class="room-price">Rs ${room.pricePKR.toLocaleString()} <span style="font-size:0.9rem;font-weight:400;color:#777;">/ night</span></div>
                <button class="btn-select" onclick="selectRoom('${room.id}')">Select This Room</button>
            </div>
        `;
        container.appendChild(card);
    });
}

// Handle Room Selection
function selectRoom(roomId) {
    currentBooking.room = roomsData.find(r => r.id === roomId);
    currentBooking.totalPrice = currentBooking.room.pricePKR * currentBooking.totalNights;

    // Populate Summary
    document.getElementById('summary-room-details').innerHTML = `
        <h4 style="color:var(--primary);margin-bottom:0.5rem">${currentBooking.room.type}</h4>
        <p style="font-size:0.9rem;color:#666;">Rs ${currentBooking.room.pricePKR.toLocaleString()} x ${currentBooking.totalNights} nights</p>
    `;
    document.getElementById('summary-checkin').innerText = currentBooking.checkIn;
    document.getElementById('summary-checkout').innerText = currentBooking.checkOut;
    document.getElementById('summary-guests').innerText = `${currentBooking.adults} Adults, ${currentBooking.children} Children`;
    document.getElementById('summary-total-price').innerText = `Rs ${currentBooking.totalPrice.toLocaleString()}`;

    showView('booking');
}

// Handle Payment Selection UI Toggle
function handlePaymentSelection(method) {
    const detailsBox = document.getElementById('payment-details-box');
    const displayNum = document.getElementById('display-act-number');
    const fileInput = document.getElementById('payment-screenshot');

    if (method === 'Bank' || method === 'JazzCash' || method === 'Easypaisa') {
        detailsBox.style.display = 'block';
        displayNum.innerText = method === 'Bank' ? 'Account: 03053102121' : `Number: 03053102121`;
        fileInput.required = true;
    } else {
        detailsBox.style.display = 'none';
        fileInput.required = false;
        fileInput.value = ''; // clear input
    }
}

// Convert File to Base64
function getBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.onerror = error => reject(error);
    });
}

// Handle Form Submission to Google Sheets (via Google Apps Script)
async function submitBooking(e) {
    e.preventDefault();

    const submitBtn = document.getElementById('submit-btn');
    submitBtn.innerText = 'Processing...';
    submitBtn.disabled = true;

    // Generate Booking ID
    const bookingId = 'AGH-' + Math.floor(100000 + Math.random() * 900000);
    const orderDate = new Date().toISOString().split('T')[0];

    // Collect Data
    const payload = {
        BookingID: bookingId,
        Date: orderDate,
        Name: document.getElementById('guest-name').value,
        Email: document.getElementById('guest-email').value,
        Phone: document.getElementById('guest-phone').value,
        Address: document.getElementById('guest-address').value,
        RoomID: currentBooking.room.id,
        CheckIn: currentBooking.checkIn,
        CheckOut: currentBooking.checkOut,
        Adults: currentBooking.adults,
        Children: currentBooking.children,
        TotalPrice: currentBooking.totalPrice,
        PaymentMethod: document.querySelector('input[name="payment_method"]:checked').value,
        Status: 'Pending Confirmation'
    };

    /* 
    ====================================================================
    GOOGLE APPS SCRIPT INTEGRATION
    ====================================================================
    Replace the URL below with your Google Apps Script Web App "Deploy" URL.
    ====================================================================
    */
    const scriptURL = 'https://script.google.com/macros/s/AKfycbySS-MlA1SAWZh1T7kG3ww5HcTcTexJAq3cZnhsQRRgT8dCoJo48OtT8BlMKZKm7ZA1sg/exec';

    try {
        // Handle File Upload if exists
        const fileInput = document.getElementById('payment-screenshot');
        if (fileInput.files.length > 0) {
            const file = fileInput.files[0];
            const base64Content = await getBase64(file);
            payload.fileName = file.name;
            payload.mimeType = file.type;
            payload.fileContent = base64Content;
        }

        const formData = new URLSearchParams();
        for (const key in payload) {
            formData.append(key, payload[key]);
        }

        // We use mode: 'no-cors' to avoid CORS issues when posting directly from browser to Apps Script.
        await fetch(scriptURL, {
            method: 'POST',
            mode: 'no-cors',
            body: formData
        });

        // Show success exactly after fetch resolves
        document.getElementById('conf-id').innerText = payload.BookingID;
        document.getElementById('conf-name').innerText = payload.Name;
        document.getElementById('conf-room').innerText = currentBooking.room.type;

        showView('confirmation');

        // Reset form
        document.getElementById('checkout-form').reset();

    } catch (error) {
        alert('There was an error processing your booking. Please try again.');
        console.error('Error:', error);
    } finally {
        submitBtn.innerText = 'Confirm Booking';
        submitBtn.disabled = false;
    }
}

// Chatbot Toggle
function toggleChatbot() {
    const w = document.getElementById('chatbot-window');
    w.classList.toggle('show');
}
