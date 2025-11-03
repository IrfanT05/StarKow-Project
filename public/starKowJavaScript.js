function selectImage(imgElement) {
  const imageName = imgElement.getAttribute('data-image-name');

  // Clear custom upload if user selects a preset image
  localStorage.removeItem('uploadedImage');

  // Get current theme from the URL if it's there
  const params = new URLSearchParams(window.location.search);
  const currentTheme = params.get('theme') || 'all';

  if (imageName) {
    // Set both image and theme in URL
    window.location.href = `${window.location.pathname}?image=${imageName}&theme=${currentTheme}`;
  } else {
    window.location.href = window.location.pathname;
  }
}


function focusImage(imgElement) {
  document.getElementById('focusImage').src = imgElement.src;
}

function filterImages(category, button) {
  const buttons = document.querySelectorAll('.navButton');

  // Update button highlight
  buttons.forEach(btn => {
      btn.classList.remove('active');
      btn.classList.remove('clicked');
  });
  button.classList.add('active');
  button.classList.add('clicked');

  // Get selected image (if any) from current URL
  const params = new URLSearchParams(window.location.search);
  const selectedImage = params.get('image');

  // Build new URL with theme and image (if one is selected)
  let url = `${window.location.pathname}?theme=${category}`;
  if (selectedImage) {
    url += `&image=${selectedImage}`;
  }

  // Reload the page with the new URL
  window.location.href = url;
}

window.onload = function () {
  const params = new URLSearchParams(window.location.search);
  const imageToFocus = params.get('image');
  const uploaded = params.get('uploaded');
  const themeToApply = params.get('theme') || 'all';

  const focusImage = (src) => {
    const focus = document.getElementById('focusImage');
    if (focus) {
      focus.src = src;
    }
  };

  if (uploaded === 'true') {
    const uploadedImageUrl = localStorage.getItem('uploadedImage');
    if (uploadedImageUrl) {
      focusImage(uploadedImageUrl);
    }
  } else if (imageToFocus) {
    const img = document.querySelector(`img[data-image-name="${imageToFocus}"]`);
    if (img) {
      focusImage(img.src);
    }
  }

  // Theme filtering
  const images = document.querySelectorAll('.photo-scroll img');
  images.forEach(img => {
    const imgCat = img.getAttribute('data-category');
    img.style.display = (themeToApply === 'all' || imgCat === themeToApply) ? 'block' : 'none';
  });

  // Button highlight
  const buttons = document.querySelectorAll('.navButton');
  buttons.forEach(btn => {
    const btnText = btn.textContent.replace(/\s/g, '').toLowerCase();
    const themeText = themeToApply.replace(/\s/g, '').toLowerCase();
    if (btnText === themeText || (themeToApply === 'all' && btn.textContent === 'All')) {
      btn.classList.add('active', 'clicked');
    } else {
      btn.classList.remove('active', 'clicked');
    }
  });
};

function handleUpload(input) {
  const file = input.files[0];
  if (file) {
    const reader = new FileReader();
    reader.onload = function (e) {
      const uploadedImageUrl = e.target.result;

      // Save to localStorage instead of URL
      localStorage.setItem('uploadedImage', uploadedImageUrl);

      // Preserve theme if it's already in URL
      const params = new URLSearchParams(window.location.search);
      const currentTheme = params.get('theme') || 'all';

      // Reload with safe URL
      const newUrl = `${window.location.pathname}?theme=${currentTheme}&uploaded=true`;
      window.location.href = newUrl;
    };
    reader.readAsDataURL(file);
  }
}

function selectImageDirect(imgElement) {
// just focus without reloading
document.getElementById('focusImage').src = imgElement.src;
}


function toggleLoginMenu() {
  const loginDropdown = document.getElementById('LoginDropdown');
  loginDropdown.style.display = loginDropdown.style.display === 'block' ? 'none' : 'block';
}

function toggleProfileMenu() {
  const profileDropdown = document.getElementById('ProfileDropdown');
  profileDropdown.style.display = profileDropdown.style.display === 'block' ? 'none' : 'block';
}

// Close dropdowns when clicking outside
window.addEventListener('click', function(event) {
  if (!event.target.closest('.logInMenu') && !event.target.closest('.profileMenu')) {
    document.getElementById('LoginDropdown').style.display = 'none';
    document.getElementById('ProfileDropdown').style.display = 'none';
  }
});

async function setupLoginDropdown() {
  try {
    const res = await fetch('/userinfo');
    const loginDropdown = document.getElementById('LoginDropdown');

    if (res.ok) {
      loginDropdown.innerHTML = `<a href="/logout">Logout</a>`;
    } else {
      loginDropdown.innerHTML = `
        <a href="signIn.html">Sign In</a>
        <a href="signUp.html">Sign Up</a>
      `;
    }
  } catch (error) {
    console.error('❌ Error setting up login dropdown:', error);
  }
}

async function setupProfileDropdown() {
  try {
    const res = await fetch('/userinfo');
    const profileDropdown = document.getElementById('ProfileDropdown');

    if (res.ok) {
      profileDropdown.innerHTML = `<a href="/userprofile">My Profile</a>`;
    } else {
      profileDropdown.innerHTML = ''; // Clear it if not logged in
      document.querySelector('.profileMenu').style.display = 'none'; // Hide profile button if not logged in
    }
  } catch (error) {
    console.error('❌ Error setting up profile dropdown:', error);
  }
}

// Run setups when page loads
window.addEventListener('DOMContentLoaded', () => {
  setupLoginDropdown();
  setupProfileDropdown();
});

async function setupBasketLink() {
  try {
    const res = await fetch('/userinfo');
    const basketLink = document.getElementById('basketLink');

    if (res.ok) {
      // Logged in --> go to user basket
      basketLink.href = '/userBasket.html';
    } else {
      // Not logged in --> go to logout basket
      basketLink.href = '/logoutBasket.html';
    }
  } catch (error) {
    console.error('❌ Error setting up basket link:', error);
  }
}

// Run it when page loads
window.addEventListener('DOMContentLoaded', setupBasketLink);
window.addEventListener('DOMContentLoaded', async () => {
  try {
    const res = await fetch('/userinfo'); // requires the user to be logged in
    if (res.ok) {
      const user = await res.json();
      // ✅ Show the message button if logged in
      document.getElementById('messageButton').style.display = 'inline-block';
    }
  } catch (err) {
    console.warn("User not logged in, hiding message icon.");
  }
});

//carousel arrows
function scrollCarousel(carouselId, direction) {
  const carousel = document.getElementById(carouselId);
  const scrollAmount = 250; // card width + margin
  carousel.scrollBy({
    left: direction * scrollAmount,
    behavior: "smooth"
  });
}

