import { useState } from 'react'
import { apiUrl } from '../utils/api'


function App() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  async function registerUser(event) {
    event.preventDefault()
    const response = await fetch(apiUrl('/register'), {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-type': 'application/json',
      },
      body: JSON.stringify({
        name, 
        email, 
        password,
      })
    })

    const data = await response.json()
    if (data.status === 'ok') {
      sessionStorage.setItem('accessToken', data.accessToken);
  }
  
    console.log(data)
  }

  return ( <div>
    <h1>Register</h1>
    <form onSubmit={registerUser}> 
      <input
        value={name} 
        onChange={(e) => setName(e.target.value)}
        type = "text" 
        placeholder="FirstName" 
      />
      <br />
      <input
        value={email} 
        onChange={(e) => setEmail(e.target.value)}
        type = "email" 
        placeholder="Email" 
      /> 
      <br />
      <input 
        value={password} 
        onChange={(e) => setPassword(e.target.value)}
        type = "password" 
        placeholder="Password"
      />
      <br />
      <input type="submit" value="Register"/> 
    </form>
    </div>
  );
}

export default App;
